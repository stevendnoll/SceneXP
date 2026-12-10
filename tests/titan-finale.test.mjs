// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A won run's ending (www/titan/js/finale.js, TASKS T9b, PRD 13.1): about
 * nine and a half seconds from the blow that fells the last titan.
 *
 * Held here: the timeline (the slow motion and its easing back, the HUD
 * going, a camera that starts on the visitor's own frame, follows the fall
 * down, turns no faster than can be watched and pulls out to rest, the gun
 * gone before the camera leaves the seat, the storm run back out and the
 * clear day coming in, and the card at its moment), the calm still, the
 * star shells, the clear day's look, the rules' part (a won run's fallen
 * lie and stay, and a screenshot address can fell a titan as a blow of the
 * rules' own), the trench's cheer when the line has held, and the page:
 * Skip and Escape go to the card, the card fades in over the last frame,
 * and Play again and Change difficulty leave the ending behind.
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { wonAt, paceAt, clearingAt, shellsOf, lookFrom } = await import('../www/titan/js/finale.js');
const { lookAt, rgb } = await import('../www/titan/js/weather.js');
const { moteAt } = await import('../www/titan/js/motes.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { isLiving } = await import('../www/titan/js/titans.js');
const S = await import('../www/titan/js/soldiers.js');
const { aimDirection, skyRise, fovFor, acrossFor, zoomedFov } = await import('../www/titan/js/stage.js');

const W = CONFIG.finale.won;
const SEAT = [0, CONFIG.seat.eyeHeight, 0];
const DEG = Math.PI / 180;
const MOMENTS = Array.from({ length: Math.round(W.card * 60) + 1 }, (_, i) => i / 60);
const FROMS = [
    { yaw: 0, pitch: 0.42, zoom: 1 },
    { yaw: CONFIG.seat.yawLimit, pitch: 0.3, zoom: 3 },
    { yaw: -CONFIG.seat.yawLimit, pitch: 0.02, zoom: 2 }
];

describe('the timeline', () => {
    test('THE WORLD SLOWS FOR THE FALL, a second and more, and is back to itself well before the camera moves', () => {
        expect(paceAt(0, W.pace)).toBeLessThan(0.5);
        expect(paceAt(0, W.pace)).toBeGreaterThan(0);
        let slow = 0;
        let last = 0;
        for (const t of MOMENTS) {
            const pace = paceAt(t, W.pace);
            expect(pace).toBeGreaterThan(0);
            expect(pace).toBeLessThanOrEqual(1);
            if (pace < 0.5) slow += 1 / 60;
            if (t > W.pace[0][0]) expect(pace).toBeGreaterThanOrEqual(last - 1e-12);
            last = pace;
        }
        expect(slow).toBeGreaterThan(1);
        expect(paceAt(W.follow.hold + 1.5, W.pace)).toBe(1);
        // Eased, never a jump from one frame to the next.
        for (const t of MOMENTS.slice(1)) expect(Math.abs(paceAt(t, W.pace) - paceAt(t - 1 / 60, W.pace))).toBeLessThan(0.03);
        // The shells go up in real time.
        expect(W.pace[W.pace.length - 1][0]).toBeLessThanOrEqual(W.shells.launches[0][0]);
    });

    test('IT BEGINS ON THE VISITOR\'S OWN FRAME, exactly, and holds it through the slow motion', () => {
        const many = [];
        for (let i = 0; i < 200; i++) many.push({ yaw: Math.sin(i * 12.9898) * CONFIG.seat.yawLimit, pitch: (Math.cos(i * 78.233) * 0.5 + 0.5) * 1.1 - 0.12, zoom: 1 + (i % 3) });
        for (const from of [...FROMS, ...many]) {
            for (const t of MOMENTS.filter((m) => m <= W.follow.hold)) {
                const at = wonAt(t, from, 0.9, CONFIG);
                expect(at.eye).toEqual(SEAT);
                expect([at.yaw, at.pitch, at.zoom]).toEqual([from.yaw, from.pitch, from.zoom]);
                expect(at.away).toBe(0);
                expect(at.gun).toBe(1);
            }
        }
    });

    test('IT FOLLOWS THE FALL DOWN: tipped the way the gun faced, to just over the horizon, at the lens\'s own zoom, still in the seat', () => {
        for (const from of FROMS) {
            const at = wonAt(W.follow.until, from, 0.9, CONFIG);
            expect(at.eye).toEqual(SEAT);
            expect(at.yaw).toBeCloseTo(from.yaw, 9);
            expect(at.pitch).toBeCloseTo(W.follow.pitch, 9);
            expect(at.zoom).toBeCloseTo(1, 9);
            // And down, never up, as it tips.
            let pitch = from.pitch;
            for (const t of MOMENTS.filter((m) => m > W.follow.hold && m <= W.follow.until)) {
                const now = wonAt(t, from, 0.9, CONFIG).pitch;
                if (from.pitch > W.follow.pitch) expect(now).toBeLessThanOrEqual(pitch + 1e-9);
                pitch = now;
            }
        }
    });

    test('A PULL OUT THAT CAN BE WATCHED, from any kill: never under the seat, never faster than a jet, never whipping round, and at rest on its last frame', () => {
        for (const from of FROMS) {
            let before = wonAt(0, from, 0.9, CONFIG);
            let fastest = 0;
            let turning = 0;
            for (const t of MOMENTS.slice(1)) {
                const at = wonAt(t, from, 0.9, CONFIG);
                expect(at.eye[1]).toBeGreaterThanOrEqual(CONFIG.seat.eyeHeight - 1e-9);
                // And it leaves the seat back and up, never first forward
                // over the parapet.
                expect(at.eye[2]).toBeGreaterThanOrEqual(-1e-9);
                fastest = Math.max(fastest, Math.hypot(...at.eye.map((v, i) => v - before.eye[i])) * 60);
                const p = aimDirection(before.yaw, before.pitch);
                const q = aimDirection(at.yaw, at.pitch);
                turning = Math.max(turning, Math.acos(Math.min(1, p.x * q.x + p.y * q.y + p.z * q.z)) * 60 / DEG);
                before = at;
            }
            expect(fastest).toBeLessThan(200);
            expect(turning).toBeLessThan(50);
            const last = W.keys[W.keys.length - 1];
            expect(wonAt(W.card, from, 0.9, CONFIG).eye).toEqual(last.eye);
            expect(wonAt(W.card + 5, from, 0.9, CONFIG).eye).toEqual(last.eye);
            // Away from the seat with the opening's own planes.
            expect(wonAt(W.card, from, 0.9, CONFIG).away).toBe(1);
            expect(wonAt(W.card, from, 0.9, CONFIG).far).toBe(CONFIG.intro.far);
        }
        expect(W.keys[W.keys.length - 1].stop).toBe(true);
        expect(W.keys[0].t).toBeGreaterThan(W.follow.until);
    });

    test('THE GUN GOES BEFORE THE CAMERA LEAVES THE SEAT, and the HUD fades in the first second', () => {
        for (const t of MOMENTS) {
            const at = wonAt(t, FROMS[0], 0.9, CONFIG);
            if (at.away > 0.2) expect([t, at.gun]).toEqual([t, 0]);
        }
        expect(wonAt(0, FROMS[0], 0.9, CONFIG).hud).toBe(1);
        expect(wonAt(W.hud[1], FROMS[0], 0.9, CONFIG).hud).toBe(0);
        expect(W.hud[1]).toBeLessThanOrEqual(1.5);
    });

    test('THE STORM GOES OUT AND THE EVENING COMES IN: the storm first, never back, and all of it by the card', () => {
        let weather = Infinity;
        let clearing = -Infinity;
        let goneAt = null;
        let fullAt = null;
        for (const t of MOMENTS) {
            const at = wonAt(t, FROMS[0], 0.9, CONFIG);
            expect(at.weather).toBeLessThanOrEqual(weather + 1e-12);
            expect(at.clearing).toBeGreaterThanOrEqual(clearing - 1e-12);
            weather = at.weather;
            clearing = at.clearing;
            if (goneAt === null && at.weather === 0) goneAt = t;
            if (fullAt === null && at.clearing === 1) fullAt = t;
        }
        expect(wonAt(0, FROMS[0], 0.9, CONFIG)).toMatchObject({ weather: 0.9, clearing: 0 });
        expect(goneAt).toBeLessThan(fullAt);
        expect(fullAt).toBeLessThanOrEqual(W.card);
        // The rain is gone with the storm, the lightning long before.
        expect(clearingAt(W.clear[0] + 0.01, 0.9, W).weather).toBeGreaterThan(0.85);
        expect(clearingAt(W.clear[1], 0.9, W)).toEqual({ weather: 0, clearing: 1 });
    });

    test('THE CARD at its moment, and the shot is done then', () => {
        expect(wonAt(W.card - 0.01, FROMS[0], 0.9, CONFIG)).toMatchObject({ card: false, done: false });
        expect(wonAt(W.card, FROMS[0], 0.9, CONFIG)).toMatchObject({ card: true, done: true });
        // About nine and a half seconds.
        expect(W.card).toBeGreaterThan(8);
        expect(W.card).toBeLessThan(11);
    });

    test('UNDER CALMER EFFECTS, A STILL: the visitor\'s own frame throughout, nothing slowed or faded, the storm cleared, and the card at the old moment', () => {
        for (const t of MOMENTS) {
            const at = wonAt(t, FROMS[1], 0.9, CONFIG, { calm: true });
            expect(at.eye).toEqual(SEAT);
            expect([at.yaw, at.pitch, at.zoom, at.pace, at.gun, at.hud]).toEqual([FROMS[1].yaw, FROMS[1].pitch, FROMS[1].zoom, 1, 1, 0]);
        }
        expect(W.calm.card).toBe(CONFIG.wait.end);
        expect(wonAt(W.calm.card, FROMS[1], 0.9, CONFIG, { calm: true })).toMatchObject({ card: true, weather: 0, clearing: 1 });
    });
});

describe('STAR SHELLS FROM THE TRENCH (Steve: "If so they never exploded")', () => {
    const F = W.shells;
    const S = F.stars;
    const groups = shellsOf(F, 3, moteAt);
    const launched = groups.filter((g) => g.heard && g.heard.kind === 'shell');
    const bursts = groups.filter((g) => g.heard && g.heard.kind === 'starburst');
    const heads = launched.map((g) => ({ ...g.list[0], after: g.after }));
    const DEG = Math.PI / 180;

    test('one shell a launch, at its moment and spot, in the palette, heard going up, and in order', () => {
        expect(heads).toHaveLength(F.launches.length);
        expect(bursts).toHaveLength(F.launches.length);
        F.launches.forEach(([after, x, z, color], i) => {
            const head = heads[i];
            expect(head.after).toBe(after);
            expect(head.at).toEqual([x, F.y, z]);
            expect(launched[i].heard.point).toEqual(head.at);
            expect(head.hot).toBe(true);
            expect(head.color).toBe(F.colors[color % F.colors.length]);
            expect(head.v[1]).toBeGreaterThanOrEqual(F.up[0] - 1e-9);
            expect(head.v[1]).toBeLessThanOrEqual(F.up[1] + 1e-9);
            expect(-head.v[2]).toBeGreaterThanOrEqual(F.out[0] - 1e-9);
            expect(-head.v[2]).toBeLessThanOrEqual(F.out[1] + 1e-9);
            expect(Math.abs(head.v[0])).toBeLessThanOrEqual(F.spread / 2 + 1e-9);
        });
        for (let i = 1; i < groups.length; i++) expect(groups[i].after).toBeGreaterThanOrEqual(groups[i - 1].after);
        expect(shellsOf(F, 3, moteAt)).toEqual(groups);
        // From the trench, in front of the seat.
        for (const [, x, z] of F.launches) {
            expect(Math.abs(x)).toBeLessThan(CONFIG.world.ridge.width / 2);
            expect(z).toBeLessThan(0);
        }
    });

    test('EACH CLIMBS OUT OVER THE AIRFIELD AND BURSTS near the top of its climb, never on the way down, high over the line and well short of overhead', () => {
        heads.forEach((head, i) => {
            const burst = bursts.find((g) => Math.abs(g.after - (head.after + head.life)) < 1e-9);
            expect(burst).toBeDefined();
            expect(head.life).toBeGreaterThanOrEqual(F.burst[0] - 1e-9);
            expect(head.life).toBeLessThanOrEqual(F.burst[1] + 1e-9);
            const at = moteAt(head, head.life - 1e-3, 0).point;
            expect(burst.list[0].at).toEqual(at);
            expect(burst.heard.point).toEqual(at);
            // Still rising, a little, when it goes.
            expect(at[1]).toBeGreaterThan(moteAt(head, head.life - 0.2, 0).point[1]);
            expect(at[1] - F.y).toBeGreaterThan(60);
            expect(at[1] - F.y).toBeLessThan(140);
            expect(-at[2]).toBeGreaterThan(150);
            expect(-at[2]).toBeLessThan(320);
            // Seen from the seat a fifth of the way up the sky, not overhead.
            const up = Math.atan2(at[1] - CONFIG.seat.eyeHeight, Math.hypot(at[0], at[2])) / DEG;
            expect([i, up > 12 && up < 30]).toEqual([i, true]);
        });
    });

    test('A SHOWER OF STARS EVERY WAY: a flash, then stars in its color or white, thrown out, slowing, sinking and burning out, wide enough to fill a part of the sky, and a little smoke', () => {
        let white = 0;
        let all = 0;
        bursts.forEach((burst) => {
            const at = burst.list[0].at;
            const head = heads.find((one) => Math.abs(one.after + one.life - burst.after) < 1e-9);
            const [flash, ...rest] = burst.list;
            expect(flash).toMatchObject({ hot: true, size: F.flash.size, life: F.flash.life, color: F.flash.color });
            const stars = rest.filter((m) => m.hot);
            const smoke = rest.filter((m) => !m.hot);
            expect(stars).toHaveLength(S.count);
            expect(smoke).toHaveLength(F.smoke.puffs);
            // Carrying a share of the shell's own way.
            const was = moteAt(head, head.life - 0.05, 0).point;
            const carry = at.map((v, k) => (v - was[k]) / (0.05 - 1e-3) * S.carry);
            const ways = { up: 0, down: 0, left: 0, right: 0, near: 0, far: 0 };
            let reach = 0;
            let lowest = Infinity;
            for (const star of stars) {
                const own = star.v.map((v, k) => v - carry[k]);
                const speed = Math.hypot(...own);
                expect(speed).toBeGreaterThanOrEqual(S.speed[0] - 1e-6);
                expect(speed).toBeLessThanOrEqual(S.speed[1] + 1e-6);
                if (own[1] > 0) ways.up += 1; else ways.down += 1;
                if (own[0] > 0) ways.right += 1; else ways.left += 1;
                if (own[2] > 0) ways.near += 1; else ways.far += 1;
                expect([head.color, S.whiteColor]).toContain(star.color);
                if (star.color === S.whiteColor) white += 1;
                all += 1;
                expect(star.life).toBeLessThanOrEqual(S.life[1] + 1e-9);
                expect(star.at).toEqual(at);
                for (let a = 0; a < star.life; a += 0.05) {
                    const p = moteAt(star, a, 0).point;
                    reach = Math.max(reach, Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]));
                    lowest = Math.min(lowest, p[1]);
                }
                // It slows in the air: the last of its way is the slowest.
                const early = Math.hypot(...moteAt(star, 0.1, 0).point.map((v, k) => v - moteAt(star, 0, 0).point[k]));
                const late = Math.hypot(...moteAt(star, star.life - 1e-3, 0).point.map((v, k) => v - moteAt(star, star.life - 0.101, 0).point[k]));
                expect(late).toBeLessThan(early);
            }
            for (const [way, n] of Object.entries(ways)) expect([way, n > S.count / 6]).toEqual([way, true]);
            // Wide enough to see from the seat: tens of meters, a good few
            // degrees of sky, and gone well over the ground.
            expect(reach).toBeGreaterThan(35);
            expect(reach).toBeLessThan(90);
            expect(Math.atan2(reach, Math.hypot(...at)) / DEG).toBeGreaterThan(8);
            expect(lowest).toBeGreaterThan(30);
            for (const puff of smoke) expect(Math.hypot(...puff.at.map((v, k) => v - at[k]))).toBeLessThanOrEqual(F.smoke.spread);
        });
        expect(white / all).toBeGreaterThan(S.white / 2);
        expect(white / all).toBeLessThan(S.white * 2);
    });

    test('IN THE FRAME AS EACH BURSTS, on any screen, for a kill straight ahead or at the end of the gun\'s swing', () => {
        for (const aspect of [16 / 9, 4 / 3, 19.5 / 9, 9 / 16, 9 / 19.5]) {
            for (const yaw of [0, -CONFIG.seat.yawLimit, CONFIG.seat.yawLimit]) {
                for (const zoom of [1, 3]) {
                    for (const burst of bursts) {
                        const p = burst.list[0].at;
                        const at = wonAt(burst.after, { yaw, pitch: 0.12, zoom }, 0.5, CONFIG);
                        const f = aimDirection(at.yaw, at.pitch);
                        const ahead = [f.x, f.y, f.z];
                        const right = [Math.cos(at.yaw), 0, Math.sin(at.yaw)];
                        const up = [right[1] * ahead[2] - right[2] * ahead[1], right[2] * ahead[0] - right[0] * ahead[2], right[0] * ahead[1] - right[1] * ahead[0]];
                        const d = p.map((v, k) => v - at.eye[k]);
                        const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
                        const tall = zoomedFov(fovFor(aspect, CONFIG.lens), at.zoom);
                        const wide = acrossFor(aspect, tall);
                        const share = Math.max(
                            Math.abs(dot(d, right) / dot(d, ahead)) / Math.tan(wide * DEG / 2),
                            Math.abs(dot(d, up) / dot(d, ahead)) / Math.tan(tall * DEG / 2)
                        );
                        expect(dot(d, ahead)).toBeGreaterThan(0);
                        // On a wide screen in the middle of it; on a phone held
                        // upright, at least on it.
                        expect([aspect, yaw, zoom, burst.after, share < (aspect > 1 ? 0.6 : 1)]).toEqual([aspect, yaw, zoom, burst.after, true]);
                    }
                }
            }
        }
    });

    test('AND LEAVES SMOKE WHERE IT WAS as it climbs', () => {
        heads.forEach((head) => {
            const trail = groups.filter((g) => !g.heard && g.after > head.after && g.after < head.after + head.life
                && Math.abs(g.list[0].at[0] - moteAt(head, g.after - head.after, 0).point[0]) < 1e-9);
            expect(trail.length).toBeGreaterThanOrEqual(Math.floor(head.life / F.trail.every) - 1);
            for (const g of trail) {
                const where = moteAt(head, g.after - head.after, 0).point;
                expect(g.list).toHaveLength(1);
                expect(g.list[0].at).toEqual(where.map((v) => expect.closeTo(v, 9)));
                expect(g.list[0].color).toBe(F.trail.color);
                expect(g.list[0].hot).toBeFalsy();
            }
        });
    });

    test('A PHONE THROWS A SMALLER SHOWER from the same shells, and every shower at once fits the burning lights\' pool', () => {
        const share = CONFIG.motes.pool.mobile.share;
        const small = shellsOf(F, 3, moteAt, share);
        const smallBursts = small.filter((g) => g.heard && g.heard.kind === 'starburst');
        smallBursts.forEach((burst, i) => {
            expect(burst.list[0].at).toEqual(bursts[i].list[0].at);
            expect(burst.list.filter((m) => m.hot)).toHaveLength(1 + Math.round(S.count * share));
        });
        const hot = (list) => list.reduce((sum, g) => sum + g.list.filter((m) => m.hot).length, 0);
        expect(hot(groups)).toBeLessThanOrEqual(CONFIG.motes.pool.hot);
        expect(hot(small)).toBeLessThanOrEqual(CONFIG.motes.pool.mobile.hot);
    });
});

describe('THE CLEAR DAY (weather.js lookAt `clearing`; Steve: "have the sky turn blue and the clouds turn white")', () => {
    const luminance = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

    test('none of it: the arc\'s own look, exactly; all of it: the config\'s clear day, and how far it has come', () => {
        for (const at of [0, 0.5, 1]) expect(lookAt(at, CONFIG, 0)).toEqual(lookAt(at, CONFIG));
        expect(lookAt(0, CONFIG).clear).toBeUndefined();
        expect(lookAt(0, CONFIG, 0.4).clear).toBe(0.4);
        const clear = lookAt(0.7, CONFIG, 1);
        const C = CONFIG.weather.clear;
        expect(clear.clear).toBe(1);
        expect(clear.fog).toEqual(rgb(C.fog).map((v) => expect.closeTo(v, 12)));
        expect(clear.zenith).toEqual(rgb(C.zenith).map((v) => expect.closeTo(v, 12)));
        expect(clear.sun.intensity).toBeCloseTo(C.sun.intensity, 12);
        // The fog's distances are never weather.
        expect([clear.near, clear.far]).toEqual([CONFIG.fog.near, CONFIG.fog.far]);
    });

    test('A BLUE SKY: pale blue at the horizon, deep blue overhead, the sun stronger and whiter than the dusk\'s, and never a white flash', () => {
        const dusk = lookAt(0, CONFIG);
        const clear = lookAt(0, CONFIG, 1);
        expect(clear.fog[2]).toBeGreaterThan(clear.fog[0] + 0.1);
        expect(clear.zenith[2]).toBeGreaterThan(clear.zenith[0] * 2);
        expect(luminance(clear.zenith)).toBeLessThan(luminance(clear.fog) - 0.2);
        expect(luminance(clear.fog)).toBeGreaterThan(luminance(dusk.fog));
        expect(luminance(clear.fog)).toBeLessThan(0.85);
        expect(clear.sun.intensity).toBeGreaterThan(dusk.sun.intensity);
        expect(Math.min(...clear.sun.color)).toBeGreaterThan(Math.min(...dusk.sun.color));
        expect(clear.fill.intensity).toBeGreaterThan(0);
    });

    test('AND BLUE FROM JUST OVER THE HORIZON (stage.js buildSky\'s second gradient), where the storm\'s keeps the fog\'s color as high as a titan\'s head', () => {
        expect(skyRise(10, CONFIG.sky)).toBe(0);
        // (The haze at the horizon is a pale blue already.)
        expect(skyRise(10, CONFIG.sky.clear)).toBeGreaterThan(0);
        // At the top of a level frame on a wide screen, a third of the way
        // to the zenith's blue and more.
        expect(skyRise(fovFor(16 / 9, CONFIG.lens) / 2, CONFIG.sky.clear)).toBeGreaterThan(0.33);
        expect(skyRise(CONFIG.sky.clear.zenithAt, CONFIG.sky.clear)).toBe(1);
        for (let up = 0; up <= 90; up += 1) expect(skyRise(up, CONFIG.sky.clear)).toBeGreaterThanOrEqual(skyRise(up, CONFIG.sky));
    });
});

describe('THE RULES, when the line has held', () => {
    test('a screenshot address can fell a titan as a blow of the rules\' own, counted as one, and nothing else', () => {
        const sim = createSim(CONFIG, 'easy');
        for (let i = 0; i < 20 * CONFIG.sim.hz; i++) sim.step({});
        const titan = sim.state.titans.find(isLiving);
        expect(titan).toBeDefined();
        expect(sim.fell(9999, CONFIG.qa.ending.blow)).toBe(0);
        expect(sim.fell(titan.id, CONFIG.qa.ending.blow)).toBeGreaterThan(0);
        expect(titan.fall).toBeTruthy();
        expect(sim.state.felled).toBe(1);
        // Down already: nothing more.
        expect(sim.fell(titan.id, CONFIG.qa.ending.blow)).toBe(0);
        expect(sim.state.felled).toBe(1);
        expect(sim.drain().some((e) => e.type === 'death' && e.id === titan.id)).toBe(true);
        // Nor once the run is decided, on any titan.
        for (let i = 0; i < 60 * CONFIG.sim.hz && !sim.state.titans.some(isLiving); i++) sim.step({});
        const other = sim.state.titans.find(isLiving);
        expect(other).toBeDefined();
        sim.state.health = 0;
        sim.step({});
        expect(sim.state.phase).toBe('lost');
        expect(sim.fell(other.id, CONFIG.qa.ending.blow)).toBe(0);
        expect(other.fall).toBeFalsy();
        expect(sim.state.felled).toBe(1);
    });

    // (A lost run's fallen used to go as they always did. Since T9c they
    // lie too: tests/titan-loss.test.mjs.)
});

describe('THE TRENCH CHEERS WHEN THE LINE HAS HELD', () => {
    const SOLDIERS = CONFIG.world.soldiers;
    const C = SOLDIERS.cheer;
    const members = Array.from({ length: 60 }, (_, i) => ({ phase: (i * 0.618) % 1, rank: i % 3, pace: 1 }));

    test('more of them join in, for longer, each still in their own way', () => {
        const won = S.momentOf({ time: 0, cheerAt: 0, won: true }, SOLDIERS);
        const fell = S.momentOf({ time: 0, cheerAt: 0 }, SOLDIERS);
        const kinds = (moment) => members.map((m) => S.reactionOf(m, moment, SOLDIERS).kind);
        const joined = (list) => list.filter((k) => k !== 'watch').length / list.length;
        expect(joined(kinds(won))).toBeGreaterThan(0.8);
        expect(joined(kinds(won))).toBeLessThan(1);
        expect(joined(kinds(won))).toBeGreaterThan(joined(kinds(fell)) + 0.2);
        // Not one movement: several kinds, delays spread over a second and more.
        expect(new Set(kinds(won)).size).toBeGreaterThanOrEqual(3);
        const delays = members.map((m) => S.reactionOf(m, won, SOLDIERS).delay);
        expect(Math.max(...delays) - Math.min(...delays)).toBeGreaterThan(1);
        for (const m of members) {
            const r = S.reactionOf(m, won, SOLDIERS);
            expect(r.length).toBeGreaterThanOrEqual(C.won.length[0] - 1e-9);
            expect(r.length).toBeLessThanOrEqual(C.won.length[1] + 1e-9);
        }
        // Even with a titan near enough to aim at (there is none, but the
        // rule says so), a won line is not busy.
        const busy = S.momentOf({ time: 0, cheerAt: 0, won: true, titans: [{ living: true, out: true, range: 100 }] }, SOLDIERS);
        expect(joined(kinds(busy))).toBeGreaterThan(0.8);
        // And it goes on longer than a fall's cheer, every reaction inside
        // its own seconds.
        const late = S.momentOf({ time: C.seconds + 1, cheerAt: 0, won: true }, SOLDIERS);
        expect(members.some((m) => S.stanceOf(m, late, SOLDIERS).pose !== 'down')).toBe(true);
        expect(C.won.seconds).toBeGreaterThan(C.seconds);
        expect(C.won.delay[1] + C.won.length[1]).toBeLessThanOrEqual(C.won.seconds);
    });
});

describe('the ending on the page', () => {
    let dom;
    let main;
    const HZ = CONFIG.sim.hz;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        if (dom) dom.uninstall();
        dom = null;
    });

    async function boot({ search = '?ending=won', reduced = false, phone = false } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'localhost', search });
        dom.windowStub.matchMedia = (media) => ({ media, matches: (reduced && /reduced-motion/.test(media)) || (phone && /coarse/.test(media)) });
        jest.resetModules();
        main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        return main;
    }

    const CARDS = ['briefing', 'pause', 'settings', 'end'];
    const cardsUp = () => CARDS.filter((card) => !dom.el(`${card}-card`).classList.contains('hidden'));
    const shown = (id) => dom.el(id).classList.contains('visible');
    const key = (code) => fire(dom.documentStub, 'keydown', { code, target: dom.documentStub.body, preventDefault() {} });
    const play = (seconds) => { for (let i = 0; i < Math.round(seconds * 60); i++) main.frame(1 / 60); };

    test('THE BLOW THAT FELLS THE LAST TITAN BEGINS THE SHOT: the buttons gone, the HUD fading, the mouse handed back, and Skip up and focused', async () => {
        await boot();
        play(1 / 60);
        const s = main.getState();
        expect(s).toMatchObject({ phase: 'won', card: null });
        expect(s.ending).toMatchObject({ kind: 'won', over: false, held: false, calm: false });
        for (const id of ['fire-btn', 'zoom-btn', 'pause-btn', 'sound-btn']) expect([id, shown(id)]).toEqual([id, false]);
        expect(dom.el('game-hud').classList.contains('ending')).toBe(true);
        expect(shown('skip-ending-btn')).toBe(true);
        expect(dom.documentStub.activeElement).toBe(dom.el('skip-ending-btn'));
        expect(cardsUp()).toEqual([]);
    });

    test('THE WORLD RUNS SLOW FOR THE FALL, the storm goes out, the shells go up and burst, and THE CARD FADES IN OVER THE LAST FRAME', async () => {
        await boot();
        play(1 / 60);
        const before = main.getState().viewTime;
        play(1);
        expect(main.getState().viewTime - before).toBeLessThan(0.5);
        const thrown = main.getState().motes.emitted;
        const shells = W.shells.launches.length;
        play(W.shells.launches[shells - 1][0] - 1);
        expect(main.getState().ending.bursts).toBe(0);
        play(1 + W.shells.burst[1] + 0.1);
        expect(main.getState().ending.bursts).toBe(shells);
        // Every shell and every shower thrown: by now the showers are most
        // of the burning lights in the air.
        expect(main.getState().motes.emitted - thrown).toBeGreaterThanOrEqual(shells * (W.shells.stars.count + 2));
        expect(main.getState().motes.hot).toBeGreaterThanOrEqual(W.shells.stars.count * 2);
        // Each heard once going up and once bursting, and never again.
        expect(main.getState().ending.heard).toBe(shells * 2);
        expect(main.getState().ending.stars).toBe(shells * (W.shells.stars.count + 2));
        play(W.card);
        const s = main.getState();
        expect(cardsUp()).toEqual(['end']);
        expect(dom.el('end-card').classList.contains('arriving')).toBe(true);
        expect(dom.el('end-title').textContent).toBe('The line held');
        expect(s.ending).toMatchObject({ over: true });
        expect([s.weather, s.clearing]).toEqual([0, 1]);
        // The bay has the day in it too.
        expect(s.bay).toBe(1);
        expect(s.ending.heard).toBe(shells * 2);
        expect(shown('skip-ending-btn')).toBe(false);
        // The titan it was decided on lies where it fell.
        expect(s.run.titans).toBe(1);
        // The card stays over the last frame, and the shot does not run on.
        const t = s.ending.t;
        play(2);
        expect(main.getState().ending.t).toBe(t);
    });

    test('THE STORM THE RUN ENDED IN GOES OUT: from where it stood to the clear day', async () => {
        await boot({ search: '?ending=won&weather=0.8' });
        play(1 / 60);
        expect(main.getState().weather).toBeCloseTo(0.8, 2);
        expect(main.getState().clearing).toBe(0);
        play(W.card);
        expect([main.getState().weather, main.getState().clearing]).toEqual([0, 1]);
    });

    test('ON A PHONE, A SMALLER SHOWER from every shell', async () => {
        await boot({ phone: true });
        play(1 / 60);
        expect(main.getState().ending).toMatchObject({ kind: 'won', calm: false });
        const share = CONFIG.motes.pool.mobile.share;
        expect(main.getState().ending.stars).toBe(W.shells.launches.length * (Math.round(W.shells.stars.count * share) + 2));
    });

    test('SKIP, or ESCAPE, goes straight to the card', async () => {
        for (const how of ['button', 'escape']) {
            await boot();
            play(1);
            if (how === 'button') dom.el('skip-ending-btn').click();
            else key('Escape');
            expect([how, cardsUp()]).toEqual([how, ['end']]);
            expect(main.getState().ending.over).toBe(true);
            expect([main.getState().weather, main.getState().clearing]).toEqual([0, 1]);
            dom.uninstall();
            dom = null;
        }
    });

    test('THE OTHER FIGHT IS WON TOO (Steve: "could we make the titan in the background also fall to the ground?"): the titan in the city falls at `city` seconds, lies there under the card, and is not back up after', async () => {
        await boot({ search: '?ending=won&farfight=60' });
        play(1 / 60);
        let s = main.getState();
        expect(s.farFight.phase).toBe('fight');
        expect(s.ending.city).toBe(false);
        play(W.city - 0.1);
        expect(main.getState().farFight).toMatchObject({ phase: 'fight', felled: false });
        play(0.2);
        s = main.getState();
        expect(s.ending.city).toBe(true);
        expect(s.farFight).toMatchObject({ felled: true, phase: 'fall', firing: 0 });
        play(CONFIG.fall.seconds + 0.5);
        expect(main.getState().farFight.phase).toBe('lie');
        play(W.card - W.city);
        expect(cardsUp()).toEqual(['end']);
        expect(main.getState().farFight).toMatchObject({ felled: true, phase: 'lie' });
        // Its fall comes before the camera pulls out, so it is seen.
        expect(W.city + CONFIG.fall.seconds).toBeLessThan(W.card);
        expect(W.city).toBeGreaterThan(W.follow.until);
        // A new run lets the fight go on, but not by standing that one up.
        dom.el('again-btn').click();
        play(1);
        expect(['lie', null]).toContain(main.getState().farFight.phase);
    });

    test('UNDER CALM THE OTHER FIGHT\'S TITAN FALLS AS THE CARD COMES UP, and before a fight has begun none ever climbs out', async () => {
        await boot({ search: '?ending=won&farfight=60', reduced: true });
        play(1 / 60);
        play(W.calm.card + 0.05);
        expect(main.getState().ending.city).toBe(true);
        expect(main.getState().farFight).toMatchObject({ felled: true, phase: 'fall' });
        dom.uninstall();
        // (The first bout begins six seconds into the setting's clock.)
        await boot();
        play(1 / 60);
        play(W.card + 0.1);
        expect(main.getState().farFight.felled).toBe(true);
        play(CONFIG.farfight.first + 2);
        expect(main.getState().farFight.phase).toBeNull();
        expect(main.getState().farFight.breaches.open).toBe(0);
    });

    test('PLAY AGAIN AND CHANGE DIFFICULTY LEAVE IT BEHIND: no ending, the storm\'s own look, and the HUD whole', async () => {
        await boot();
        play(1);
        dom.el('skip-ending-btn').click();
        dom.el('again-btn').click();
        expect(main.getState()).toMatchObject({ phase: 'playing', ending: null, clearing: 0, weather: 0 });
        play(1 / 60);
        expect(main.getState().bay).toBe(0);
        expect(dom.el('game-hud').classList.contains('ending')).toBe(false);
        expect(shown('skip-ending-btn')).toBe(false);
        dom.uninstall();
        await boot();
        play(1);
        dom.el('skip-ending-btn').click();
        dom.el('end-level-btn').click();
        expect(main.getState()).toMatchObject({ phase: 'briefing', ending: null, clearing: 0 });
    });

    test('UNDER REDUCED MOTION, A STILL: nothing slowed, no shells, the HUD simply gone, and the card at the old moment', async () => {
        await boot({ reduced: true });
        play(1 / 60);
        const before = main.getState().viewTime;
        expect(main.getState().ending).toMatchObject({ calm: true, groups: 0 });
        expect(dom.el('game-hud').classList.contains('ended')).toBe(true);
        play(1);
        expect(main.getState().viewTime - before).toBeCloseTo(1, 1);
        play(W.calm.card - 1 + 0.1);
        expect(cardsUp()).toEqual(['end']);
        expect([main.getState().weather, main.getState().clearing]).toEqual([0, 1]);
    });

    test('?ending=won&at=6 HOLDS IT THERE, the world stopped, until Skip goes on to the card', async () => {
        await boot({ search: '?ending=won&at=6' });
        const held = main.getState();
        expect(held.ending.t).toBeCloseTo(6, 1);
        expect(held.ending).toMatchObject({ held: true, over: false });
        const view = held.viewTime;
        play(1);
        expect(main.getState().ending.t).toBe(held.ending.t);
        expect(main.getState().viewTime).toBe(view);
        dom.el('skip-ending-btn').click();
        expect(cardsUp()).toEqual(['end']);
        expect(main.getState().stopped).toBe(false);
    });

    test('NOT FROM THE PUBLIC SITE: ?ending=won there is the ordinary page', async () => {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'www.scenexp.com', search: '?ending=won' });
        jest.resetModules();
        main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        expect(main.getState()).toMatchObject({ phase: 'intro', ending: null, run: null });
        expect(HZ).toBe(60);
    });
});
