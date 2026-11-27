// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A lost run's ending (www/titan/js/finale.js `lostAt`, TASKS T9c, PRD
 * 13.1): about seven seconds from the blow that ends the line.
 *
 * Held here: the timeline (the visitor's own frame, the mount giving way,
 * the dust-colored wash that only ever darkens toward dust, the crews gone
 * only under it, a climb out of the dust that never comes faster than can
 * be watched, the titans at the line in the frame, and the convoy of every
 * transport that got away, in the frame on any screen), the rain letting
 * up under the dust before the camera leaves the air it falls in (it is a
 * box round the seat, and seen from outside it is a box), the calm still,
 * the dust over the line, the rules (every titan still up eases to standing
 * on the foot it had planted, one climbing out goes on climbing, the fallen
 * stay, a win and a loss in one step is a win, and a screenshot address's
 * blow), the mount heard, the view of the convoy and the wash, and the page.
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { lostAt, lurch, washAt, washColor, convoyAt, bankOf } = await import('../www/titan/js/finale.js');
const { lookAt, rainStreaks, streakPositions } = await import('../www/titan/js/weather.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { isLiving, createTitan, poseOf, settleTitan } = await import('../www/titan/js/titans.js');
const { settlePlacement, stancePose, standStance, walkPlacement, kneelPose, blendPose, rootFor } = await import('../www/titan/js/gait.js');
const { jointsOf } = await import('../www/titan/js/rig.js');
const { lanePoint } = await import('../www/titan/js/field.js');
const { aimDirection, fovFor, acrossFor, zoomedFov } = await import('../www/titan/js/stage.js');
const { hearSetting, createHearing } = await import('../www/titan/js/sound.js');
const { AT_GUN } = await import('../www/titan/js/board.js');

const L = CONFIG.finale.lost;
const DEG = Math.PI / 180;
const SEAT = [0, CONFIG.seat.eyeHeight, 0];
const LIMIT = CONFIG.seat.yawLimit;
const FROMS = [
    { yaw: 0, pitch: 0.1, zoom: 1 },
    { yaw: -LIMIT, pitch: 0.42, zoom: 3 },
    { yaw: LIMIT, pitch: -0.05, zoom: 2 },
    { yaw: 0.7123, pitch: 0.3333, zoom: 1.5 }
];
// How far past its rest the mount's lurch goes, at most.
const DEEPEST = Math.max(...Array.from({ length: 1001 }, (_, i) => lurch(i / 1000, L.tip.back)));
const MOMENTS = Array.from({ length: Math.round(L.card * 60) + 1 }, (_, i) => i / 60);
const luminance = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const turnOf = (a, b) => {
    const p = aimDirection(a.yaw, a.pitch);
    const q = aimDirection(b.yaw, b.pitch);
    return Math.acos(Math.min(1, p.x * q.x + p.y * q.y + p.z * q.z)) / DEG;
};

/** Where `point` is on a camera's frame, as a share of the half frame (over
 *  1 is off it), for a screen of `aspect`. */
function shareOnScreen(at, point, aspect) {
    const f = aimDirection(at.yaw, at.pitch);
    const ahead = [f.x, f.y, f.z];
    const right = [Math.cos(at.yaw), 0, Math.sin(at.yaw)];
    const up = [right[1] * ahead[2] - right[2] * ahead[1], right[2] * ahead[0] - right[0] * ahead[2], right[0] * ahead[1] - right[1] * ahead[0]];
    const d = point.map((v, k) => v - at.eye[k]);
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = dot(d, ahead);
    if (z <= 0) return Infinity;
    const tall = zoomedFov(fovFor(aspect, CONFIG.lens), at.zoom);
    const wide = acrossFor(aspect, tall);
    return Math.max(Math.abs(dot(d, right) / z) / Math.tan(wide * DEG / 2), Math.abs(dot(d, up) / z) / Math.tan(tall * DEG / 2));
}

describe('the timeline', () => {
    test('IT BEGINS ON THE VISITOR\'S OWN FRAME, exactly: the seat, the aim, the sight\'s zoom, level', () => {
        for (const from of FROMS) {
            const at = lostAt(0, from, 4, 0.6, CONFIG);
            expect(at.eye).toEqual(SEAT);
            expect([at.yaw, at.pitch, at.zoom, at.roll]).toEqual([from.yaw, from.pitch, from.zoom, 0]);
            expect(at).toMatchObject({ away: 0, pace: 1, hud: 1, gun: 1, crews: 1, card: false, done: false });
            expect(at.wash.opacity).toBe(0);
        }
    });

    test('THE MOUNT GIVES WAY: the eye drops, tips down and rolls, past where it comes to rest by a little and back, and the sight lets go', () => {
        expect(lurch(0, L.tip.back)).toBe(0);
        expect(lurch(1, L.tip.back)).toBe(1);
        let most = 0;
        for (let u = 0; u <= 1; u += 0.01) most = Math.max(most, lurch(u, L.tip.back));
        expect(most).toBeGreaterThan(1.02);
        expect(most).toBeLessThan(1.15);
        for (const from of FROMS) {
            const at = lostAt(L.tip.at + L.tip.seconds + 0.05, from, 4, 0.6, CONFIG);
            expect(at.eye[1]).toBeCloseTo(SEAT[1] - L.tip.drop, 9);
            expect(at.pitch).toBeCloseTo(from.pitch + L.tip.pitch, 9);
            expect(at.pitch).toBeLessThan(from.pitch - 0.1);
            expect(Math.abs(at.roll)).toBeGreaterThan(5 * DEG);
            expect(at.zoom).toBe(1);
            // Still in the emplacement: the shake goes on.
            expect(at.away).toBe(0);
        }
    });

    test('THE GUN GOES DOWN WITH IT, and the HUD away, before the camera leaves the seat', () => {
        for (const t of MOMENTS) {
            const at = lostAt(t, FROMS[0], 4, 0.6, CONFIG);
            if (at.away > 0) expect([t, at.gun, at.hud]).toEqual([t, 0, 0]);
        }
        expect(lostAt(L.rise, FROMS[0], 4, 0.6, CONFIG).gun).toBe(0);
    });

    test('THE WASH RISES OVER THE FRAME AS A FADE, NEVER A FLASH: it only ever eases, it never covers more than `thick`, and it thins and sinks as the view climbs out', () => {
        let last = washAt(0, L.wash);
        let rising = true;
        for (const t of MOMENTS.slice(1)) {
            const now = washAt(t, L.wash);
            expect(Math.abs(now.opacity - last.opacity)).toBeLessThan(0.03);
            expect(Math.abs(now.rise - last.rise)).toBeLessThan(0.03);
            expect(now.opacity).toBeLessThanOrEqual(L.wash.thick + 1e-12);
            if (rising && now.opacity < last.opacity - 1e-12) rising = false;
            // Up, and then only down: never a second swell.
            if (!rising) expect(now.opacity).toBeLessThanOrEqual(last.opacity + 1e-12);
            last = now;
        }
        expect(washAt(L.wash.rise[1], L.wash)).toEqual({ opacity: L.wash.thick, rise: 1 });
        expect(washAt(L.card, L.wash)).toEqual({ opacity: L.wash.left, rise: L.wash.sink });
        expect(L.wash.left).toBeGreaterThan(0);
        expect(L.wash.left).toBeLessThan(0.3);
    });

    test('ITS COLOR IS THE DUST\'S, AND DARKER THAN THE SKY in any storm a run can end in: it takes the frame toward dust, never lightens it', () => {
        for (let storm = 0; storm <= 1; storm += 0.05) {
            const look = lookAt(storm, CONFIG);
            const color = washColor(look, L.wash);
            expect(luminance(color)).toBeLessThan(luminance(look.fog) * 0.75);
            expect(luminance(color)).toBeGreaterThan(luminance(look.fog) * 0.5);
            // Dust: warm, red over green over blue.
            expect(color[0]).toBeGreaterThan(color[1]);
            expect(color[1]).toBeGreaterThan(color[2]);
        }
    });

    test('THE CREWS PULL BACK ONLY UNDER THE DUST: the trench empties when the wash is at its thickest, and stays empty', () => {
        let gone = false;
        for (const t of MOMENTS) {
            const at = lostAt(t, FROMS[0], 4, 0.6, CONFIG);
            if (!gone && at.crews === 0) {
                gone = true;
                expect(at.wash.opacity).toBeGreaterThanOrEqual(L.wash.thick - 1e-9);
            }
            if (gone) expect(at.crews).toBe(0);
        }
        expect(gone).toBe(true);
    });

    test('THROUGH THE DUST: up out of the emplacement and back over the line, never under where the mount dropped it nor forward of the seat, level again, and high at the end', () => {
        for (const from of FROMS) {
            for (const n of [0, 4, 26]) {
                for (const t of MOMENTS) {
                    const at = lostAt(t, from, n, 0.6, CONFIG);
                    expect(at.eye[1]).toBeGreaterThanOrEqual(SEAT[1] - L.tip.drop * DEEPEST - 1e-9);
                    expect(at.eye[2]).toBeGreaterThanOrEqual(-1e-9);
                    if (t >= L.rise + L.level) expect(at.roll).toBe(0);
                }
                const end = lostAt(L.card, from, n, 0.6, CONFIG);
                expect(end.eye[1]).toBeGreaterThan(40);
                expect(end.away).toBe(1);
                expect([end.near, end.far]).toEqual([CONFIG.intro.near, CONFIG.intro.far]);
            }
        }
    });

    test('NEVER A TURN FASTER THAN CAN BE WATCHED: a quick re-aim only while the dust is thick, the lurch the only jolt, from any aim', () => {
        for (const from of FROMS) {
            for (const n of [0, 1, 12, 26]) {
                let last = lostAt(0, from, n, 0.6, CONFIG);
                for (const t of MOMENTS.slice(1)) {
                    const at = lostAt(t, from, n, 0.6, CONFIG);
                    const rate = turnOf(at, last) * 60;
                    if (t <= L.tip.at + L.tip.seconds) expect(rate).toBeLessThan(60);
                    else if (at.wash.opacity < 0.85) expect([t, rate < 45]).toEqual([t, true]);
                    else expect(rate).toBeLessThan(100);
                    last = at;
                }
            }
        }
    });

    test('THE TITANS LEFT STAND AT THE LINE, IN THE FRAME: from their feet to their heads, as the climb comes to rest, on a wide screen', () => {
        const rest = L.keys[L.keys.length - 1].t;
        const at = lostAt(rest, FROMS[0], 0, 0.6, CONFIG);
        for (const lane of CONFIG.lanes) {
            for (const kind of ['walker', 'brute', 'apex'].filter((k) => CONFIG.titans.kinds[k])) {
                const titan = createTitan(1, { kind, lane: lane.id }, CONFIG, CONFIG.difficulty.hard, { risen: true });
                const spot = lanePoint(titan.lane, titan.lane.length);
                for (const y of [0, titan.build.height]) {
                    expect([lane.id, kind, y, shareOnScreen(at, [spot.x, y, spot.z], 16 / 9) < 1]).toEqual([lane.id, kind, y, true]);
                }
            }
        }
    });

    test('WHAT IT WAS FOR: one transport for every titan felled, each climbing away over the bay, none on another, all in the frame at the card on any screen', () => {
        for (let n = 1; n <= 26; n++) {
            const at = lostAt(L.card, FROMS[1], n, 0.6, CONFIG);
            expect(at.convoy).toHaveLength(n);
            for (const craft of at.convoy) {
                expect(craft.climb).toBeGreaterThan(0);
                expect(craft.point[0]).toBeLessThan(-100);
                for (const aspect of [16 / 9, 4 / 3, 19.5 / 9, 9 / 16, 9 / 19.5]) {
                    expect([n, aspect, shareOnScreen(at, craft.point, aspect) < 0.8]).toEqual([n, aspect, true]);
                }
            }
            for (let i = 0; i < n; i++) {
                for (let j = i + 1; j < n; j++) {
                    expect(Math.hypot(...at.convoy[i].point.map((v, k) => v - at.convoy[j].point[k]))).toBeGreaterThan(25);
                }
            }
            // Flying on: a moment later each is further along and higher.
            const on = convoyAt(n, L.card + 0.5, CONFIG);
            on.forEach((craft, i) => {
                expect(craft.point[1]).toBeGreaterThan(at.convoy[i].point[1]);
                expect(craft.point[2]).toBeLessThan(at.convoy[i].point[2]);
            });
        }
    });

    test('NONE FELLED: no convoy, the view rests on the line, and the card comes sooner', () => {
        const rest = L.keys[L.keys.length - 1];
        const at = lostAt(L.cardNone, FROMS[0], 0, 0.6, CONFIG);
        expect(at.convoy).toEqual([]);
        expect(at.eye).toEqual(rest.eye.map((v) => expect.closeTo(v, 9)));
        expect(at).toMatchObject({ card: true, done: true });
        expect(lostAt(L.cardNone - 0.01, FROMS[0], 0, 0.6, CONFIG).card).toBe(false);
        // Come to rest there, not stopped short at speed: its last frame a
        // small part of the way the last stretch averaged.
        const before = L.keys[L.keys.length - 2];
        const average = Math.hypot(...rest.eye.map((v, k) => v - before.eye[k])) / (rest.t - before.t);
        const a = lostAt(rest.t - 1 / 60, FROMS[0], 0, 0.6, CONFIG).eye;
        const b = lostAt(rest.t, FROMS[0], 0, 0.6, CONFIG).eye;
        expect(Math.hypot(...a.map((v, k) => v - b[k])) * 60).toBeLessThan(average * 0.05);
        expect(lostAt(L.card - 0.01, FROMS[0], 3, 0.6, CONFIG).card).toBe(false);
        expect(lostAt(L.card, FROMS[0], 3, 0.6, CONFIG).card).toBe(true);
    });

    test('THE STORM STAYS WHERE THE RUN LEFT IT: a loss never clears (only its rain lets up, below)', () => {
        for (const t of MOMENTS) expect(lostAt(t, FROMS[0], 4, 0.63, CONFIG)).toMatchObject({ weather: 0.63, clearing: 0, pace: 1 });
    });

    test('THE RAIN LETS UP UNDER THE DUST: all of it as the shot begins, none once the camera is out of the air it falls in, and it only changes while the wash is at its thickest', () => {
        // Where the rain is drawn (stormview.js: the box lifted to the eye's
        // height), over a fall through the whole box.
        const R = CONFIG.weather.rainfall;
        const streaks = rainStreaks(R, R.count);
        const lo = [Infinity, Infinity, Infinity];
        const hi = [-Infinity, -Infinity, -Infinity];
        for (let s = 0; s < (R.box.y[1] - R.box.y[0]) / R.fall; s += 0.1) {
            const ends = streakPositions(streaks, s, R, SEAT[1]);
            for (let i = 0; i < ends.length; i++) {
                lo[i % 3] = Math.min(lo[i % 3], ends[i]);
                hi[i % 3] = Math.max(hi[i % 3], ends[i]);
            }
        }
        const inRain = (eye) => eye.every((v, k) => v >= lo[k] && v <= hi[k]);
        let outside = 0;
        let falling = 0;
        let fading = 0;
        for (const from of FROMS) {
            for (const n of [0, 4]) {
                let before = lostAt(0, from, n, 0.9, CONFIG);
                expect(before.rain).toBe(1);
                for (const t of MOMENTS.slice(1)) {
                    const at = lostAt(t, from, n, 0.9, CONFIG);
                    expect(at.rain).toBeGreaterThanOrEqual(0);
                    expect(at.rain).toBeLessThanOrEqual(before.rain);
                    if (at.rain !== before.rain) {
                        fading += 1;
                        for (const one of [before, at]) {
                            expect(one.wash.opacity).toBeGreaterThanOrEqual(L.wash.thick - 1e-9);
                            expect(one.wash.rise).toBeGreaterThanOrEqual(1 - 1e-9);
                        }
                    }
                    if (!inRain(at.eye)) {
                        outside += 1;
                        expect([t, at.rain]).toEqual([t, 0]);
                    } else if (at.rain === 1) falling += 1;
                    before = at;
                }
                expect(before.rain).toBe(0);
            }
        }
        expect(outside).toBeGreaterThan(0);
        expect(falling).toBeGreaterThan(0);
        expect(fading).toBeGreaterThan(0);
    });

    test('UNDER CALM THE RAIN LETS UP TOO, a fade and never a cut: all of it at first, none by the card, and never a fiftieth of it gone in one frame', () => {
        let before = lostAt(0, FROMS[1], 4, 0.9, CONFIG, { calm: true }).rain;
        expect(before).toBe(1);
        let fading = 0;
        for (const t of MOMENTS.slice(1)) {
            const rain = lostAt(t, FROMS[1], 4, 0.9, CONFIG, { calm: true }).rain;
            expect(before - rain).toBeGreaterThanOrEqual(0);
            expect(before - rain).toBeLessThan(0.02);
            if (rain !== before) fading += 1;
            before = rain;
        }
        expect(fading).toBeGreaterThan(30);
        expect(lostAt(L.calm.card, FROMS[1], 4, 0.9, CONFIG, { calm: true }).rain).toBe(0);
    });

    test('UNDER CALM, A STILL: the visitor\'s frame throughout, the wash faded up and never risen, the trench empty after it, and the card at the old moment', () => {
        for (const from of FROMS) {
            for (const t of MOMENTS) {
                const at = lostAt(t, from, 4, 0.6, CONFIG, { calm: true });
                expect(at.eye).toEqual(SEAT);
                expect([at.yaw, at.pitch, at.roll, at.zoom]).toEqual([from.yaw, from.pitch, 0, from.zoom]);
                expect(at.convoy).toEqual([]);
                expect(at.wash.rise).toBe(1);
                expect(at.wash.opacity).toBeLessThanOrEqual(L.calm.thick + 1e-12);
                expect(at.card).toBe(t >= L.calm.card);
                if (t >= L.calm.wash[1]) expect(at.crews).toBe(0);
            }
        }
        expect(lostAt(L.calm.wash[1], FROMS[0], 4, 0.6, CONFIG, { calm: true }).wash.opacity).toBeCloseTo(L.calm.thick, 12);
    });
});

describe('THE DUST OVER THE LINE', () => {
    const B = L.bank;
    const groups = bankOf(B, 5);

    test('billows along the trench, from the gun outward, soft and long enough to outlast the card, the same every time', () => {
        expect(groups).toHaveLength(B.count);
        expect(bankOf(B, 5)).toEqual(groups);
        for (let i = 1; i < groups.length; i++) expect(groups[i].after).toBeGreaterThanOrEqual(groups[i - 1].after);
        for (const g of groups) {
            const [m] = g.list;
            expect(m.hot).toBeFalsy();
            expect(m.at[0]).toBeGreaterThanOrEqual(B.x[0]);
            expect(m.at[0]).toBeLessThanOrEqual(B.x[1]);
            expect(m.at[2]).toBeGreaterThanOrEqual(B.z[0]);
            expect(m.at[2]).toBeLessThanOrEqual(B.z[1]);
            expect(g.after + m.life).toBeGreaterThan(L.card);
            expect(B.colors).toContain(m.color);
            // From the gun outward: never earlier than its distance allows.
            const reach = Math.max(Math.abs(B.x[0]), Math.abs(B.x[1]));
            expect(g.after).toBeGreaterThanOrEqual(B.at[0] + (B.at[1] - B.at[0]) * Math.abs(m.at[0]) / reach - 1e-9);
            expect(g.after).toBeLessThanOrEqual(B.at[1] + B.jitter + 1e-9);
        }
        // Over the camera's way up out of the emplacement.
        expect(groups.some((g) => Math.abs(g.list[0].at[0]) < 20)).toBe(true);
    });

    test('A PHONE THROWS HALF, and every billow fits the soft pool at once', () => {
        const share = CONFIG.motes.pool.mobile.share;
        expect(bankOf(B, 5, share)).toHaveLength(Math.round(B.count * share));
        expect(B.count).toBeLessThan(CONFIG.motes.pool.soft / 4);
        expect(Math.round(B.count * share)).toBeLessThan(CONFIG.motes.pool.mobile.soft / 4);
    });
});

describe('THE RULES, when the line has fallen', () => {
    const atLine = (titan) => isLiving(titan) && titan.state !== 'rising' && titan.state !== 'walking';

    /** A medium run played `seconds` with nobody at the gun and the line kept
     *  up, then ended. */
    function lostRun(seconds) {
        const sim = createSim(CONFIG, 'medium');
        for (let i = 0; i < seconds * CONFIG.sim.hz && sim.state.phase === 'running'; i++) {
            sim.step({});
            sim.state.health = sim.state.maxHealth;
        }
        sim.drain();
        return sim;
    }

    test('EVERY TITAN STILL UP EASES TO STANDING WHERE IT IS, ON THE FOOT IT HAD PLANTED: that foot never moves, no foot goes under the ground, and it ends standing square', () => {
        const seen = new Set();
        for (const seconds of [40, 60, 75, 95, 120]) {
            const sim = lostRun(seconds);
            const up = sim.state.titans.filter((t) => isLiving(t) && t.state !== 'rising');
            for (const t of up) seen.add(t.state + (t.throwing ? '+throw' : ''));
            const before = new Map(up.map((t) => {
                const p = sim.placed(t);
                return [t.id, { planted: p.planted || 'L', joints: jointsOf(t.build, p.pose, p.place), pose: p.pose }];
            }));
            sim.state.health = 0;
            sim.step({});
            expect(sim.state.phase).toBe('lost');
            for (let i = 0; i < (CONFIG.gait.settle + 0.5) * CONFIG.sim.hz; i++) {
                sim.step({});
                for (const t of up) {
                    const was = before.get(t.id);
                    const p = sim.placed(t);
                    const j = jointsOf(t.build, p.pose, p.place);
                    const sole = `sole${was.planted}`;
                    expect(Math.hypot(j[sole][0] - was.joints[sole][0], j[sole][2] - was.joints[sole][2])).toBeLessThan(1e-6);
                    expect(Math.min(j.soleL[1], j.soleR[1])).toBeGreaterThan(-1e-6);
                }
            }
            for (const t of up) {
                const square = stancePose(t.build, standStance(CONFIG.gait));
                const p = sim.placed(t);
                for (const [bone, a] of Object.entries(square)) {
                    expect([t.id, bone, p.pose[bone].x]).toEqual([t.id, bone, expect.closeTo(a.x || 0, 12)]);
                    expect([t.id, bone, p.pose[bone].z || 0]).toEqual([t.id, bone, expect.closeTo(a.z || 0, 12)]);
                }
            }
        }
        // Walking, and at the line, at the least.
        expect([...seen].some((s) => s.startsWith('walking'))).toBe(true);
        expect([...seen].some((s) => !s.startsWith('walking'))).toBe(true);
    });

    test('NO JUMP AS IT BEGINS: the first step of easing is the pose it was frozen in, near enough', () => {
        const sim = lostRun(75);
        const up = sim.state.titans.filter((t) => isLiving(t) && t.state !== 'rising');
        expect(up.length).toBeGreaterThan(0);
        // (The step that decides it is still a step of the run: the pose is
        // frozen as it leaves it.)
        sim.state.health = 0;
        sim.step({});
        expect(sim.state.phase).toBe('lost');
        const frozen = new Map(up.map((t) => [t.id, sim.placed(t)]));
        sim.step({});
        for (const t of up) {
            const was = frozen.get(t.id);
            const now = sim.placed(t);
            for (const bone of Object.keys(was.pose)) {
                expect(Math.abs((now.pose[bone].x || 0) - (was.pose[bone].x || 0))).toBeLessThan(0.01);
            }
            expect(Math.hypot(now.place.x - was.place.x, now.place.z - was.place.z)).toBeLessThan(0.05);
        }
    });

    test('FROM ANY POSE THE RULES HAVE: mid-stride on either foot, the wind-up, the blow, and a knee, each on its own planted foot', () => {
        const gait = CONFIG.gait;
        for (const kind of Object.keys(CONFIG.titans.kinds)) {
            const titan = createTitan(1, { kind, lane: 2 }, CONFIG, CONFIG.difficulty.hard, { risen: true });
            const { build, lane } = titan;
            const alives = [];
            for (const walked of [0.3, 0.5, 0.9, 1.4].map((k) => k * build.step + 2 * build.step)) {
                const w = walkPlacement(build, lane, walked, gait);
                alives.push({ pose: w.pose, place: w.place, planted: w.planted });
            }
            const lineSpot = lanePoint(lane, lane.length, build.hipHalf);
            for (const stance of [gait.stances.windup, gait.stances.strike]) {
                const pose = stancePose(build, stance);
                alives.push({ pose, place: rootFor(build, pose, lane.heading, lineSpot, 'L'), planted: 'L' });
            }
            const kneel = blendPose(stancePose(build, standStance(gait)), kneelPose(build, 'R', build.step * 0.4, gait), 0.8);
            alives.push({ pose: kneel, place: rootFor(build, kneel, lane.heading, lineSpot, 'L'), planted: 'L' });
            for (const alive of alives) {
                const sole = jointsOf(build, alive.pose, alive.place)[`sole${alive.planted}`];
                for (let u = 0; u <= 1.0001; u += 0.05) {
                    const now = settlePlacement(build, alive, u, gait);
                    const j = jointsOf(build, now.pose, now.place);
                    expect(Math.hypot(j[`sole${alive.planted}`][0] - sole[0], j[`sole${alive.planted}`][2] - sole[2])).toBeLessThan(1e-6);
                    expect(j[`sole${alive.planted}`][1]).toBeCloseTo(0, 6);
                }
                const end = settlePlacement(build, alive, 1, gait);
                expect(end.pose).toEqual(stancePose(build, standStance(gait)));
            }
        }
    });

    test('ONE CLIMBING OUT GOES ON CLIMBING, to the top and no further, and nothing a titan does now is heard or felt', () => {
        const titan = createTitan(1, { kind: 'walker', lane: 3 }, CONFIG, CONFIG.difficulty.hard);
        expect(titan.state).toBe('rising');
        titan.t = titan.rise * 0.4;
        settleTitan(titan, 1);
        expect(titan.t).toBeCloseTo(titan.rise * 0.4 + 1, 9);
        for (let i = 0; i < 100; i++) settleTitan(titan, 1);
        expect(titan.t).toBe(titan.rise);
        expect(titan.settle).toBeUndefined();
        expect(poseOf(titan, CONFIG)).toBeDefined();
        // On the page's own rules: a lost run's steps make no sound of a titan.
        const sim = lostRun(75);
        sim.state.health = 0;
        sim.step({});
        sim.drain();
        for (let i = 0; i < 4 * CONFIG.sim.hz; i++) sim.step({});
        const said = sim.drain().map((e) => e.type);
        for (const type of ['strike', 'windup', 'step', 'footfall', 'throw', 'risen', 'breach', 'released', 'damaged']) expect(said).not.toContain(type);
    });

    test('WHAT FELL STAYS WHERE IT FELL for the shot and the card, as on a win', () => {
        const sim = createSim(CONFIG, 'easy');
        for (let i = 0; i < 20 * CONFIG.sim.hz; i++) sim.step({});
        const titan = sim.state.titans.find(isLiving);
        sim.fell(titan.id, CONFIG.qa.ending.blow);
        sim.state.health = 0;
        sim.step({});
        expect(sim.state.phase).toBe('lost');
        for (let i = 0; i < 30 * CONFIG.sim.hz; i++) sim.step({});
        const lying = sim.state.titans.find((t) => t.id === titan.id);
        expect(lying).toBeDefined();
        expect(lying.gone).toBeFalsy();
    });

    test('A WIN AND A LOSS IN THE SAME STEP IS A WIN (PRD 13.3)', () => {
        const sim = createSim({ ...CONFIG, waves: { ...CONFIG.waves, easy: [{ kind: 'walker', lane: 3, gap: 0 }] } }, 'easy');
        for (let i = 0; i < 60 * CONFIG.sim.hz && !sim.state.titans.some((t) => isLiving(t) && t.state === 'walking'); i++) sim.step({});
        const last = sim.state.titans.find(isLiving);
        sim.fell(last.id, CONFIG.qa.ending.blow);
        sim.state.health = 0;
        sim.step({});
        expect(sim.state.phase).toBe('won');
    });

    test('A SCREENSHOT ADDRESS CAN END THE LINE as a titan\'s own blow, and nothing else: all the health there is, once', () => {
        const sim = lostRun(75);
        const titan = sim.state.titans.find(atLine) || sim.state.titans.find(isLiving);
        const health = sim.state.health;
        expect(sim.ruin(titan.id)).toBe(health);
        expect(sim.drain()).toEqual([
            { type: 'strike', id: titan.id, damage: health },
            { type: 'damaged', id: titan.id, amount: health, health: 0 }
        ]);
        expect(sim.ruin(titan.id)).toBe(0);
        sim.step({});
        expect(sim.state.phase).toBe('lost');
        expect(sim.ruin(titan.id)).toBe(0);
        // Nor a run already won, with the line still standing.
        const won = createSim({ ...CONFIG, waves: { ...CONFIG.waves, easy: [{ kind: 'walker', lane: 3, gap: 0 }] } }, 'easy');
        for (let i = 0; i < 60 * CONFIG.sim.hz && !won.state.titans.some((t) => isLiving(t) && t.state === 'walking'); i++) won.step({});
        won.fell(won.state.titans.find(isLiving).id, CONFIG.qa.ending.blow);
        won.step({});
        expect(won.state.phase).toBe('won');
        const left = won.state.health;
        expect(left).toBeGreaterThan(0);
        expect(won.ruin(1)).toBe(0);
        expect(won.state.health).toBe(left);
        won.drain();
        won.step({});
        expect(won.state.phase).toBe('won');
    });
});

describe('THE MOUNT, HEARD', () => {
    test('steel giving way and the gun\'s weight coming down on it, at the gun, on the board with the gun\'s own', () => {
        const point = [0, CONFIG.seat.eyeHeight - 3, 0];
        const cues = hearSetting(createHearing(), [{ kind: 'mount', point }], { x: 0, y: CONFIG.seat.eyeHeight, z: 0, yaw: 0 }, CONFIG.sound, { rng: () => 0.5 });
        expect(cues.map((c) => c.voice)).toEqual(['mount']);
        expect(cues[0].delay).toBeLessThan(0.02);
        const layers = CONFIG.sound.voices.mount.layers;
        expect(layers.some((l) => l.noise === 'bandpass' && l.tremolo)).toBe(true);
        expect(layers.some((l) => l.tone && l.hz < 60 && l.at > 0.1)).toBe(true);
        expect(AT_GUN).toContain('mount');
    });
});

describe('THE CONVOY AND THE WASH, DRAWN (finaleview.js, on real three)', () => {
    let THREE;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
    });
    afterAll(() => { delete globalThis.THREE; });

    function element() {
        const classes = new Set();
        const custom = {};
        return {
            classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)), contains: (name) => classes.has(name) },
            style: { setProperty: (name, value) => { custom[name] = value; }, custom },
            classes
        };
    }

    test('THE BACKGROUND\'S OWN TRANSPORT, baked into one shape and drawn as many times as the longest run can fell, each where finale.js puts it', async () => {
        const { createAmbientView } = await import('../www/titan/js/ambientview.js');
        const { createFinaleView } = await import('../www/titan/js/finaleview.js');
        const scene = new THREE.Scene();
        const ambient = createAmbientView(scene, CONFIG);
        const view = createFinaleView(scene, CONFIG, { template: ambient.transport });
        const most = Math.max(...Object.values(CONFIG.waves).filter(Array.isArray).map((list) => list.length - 1));
        expect(view.convoy.isInstancedMesh).toBe(true);
        expect(view.convoy.instanceMatrix.count).toBe(most);
        expect(view.convoy.material).toBe(ambient.transport.children.find((c) => c.isMesh).material);
        // Every part of it, in one shape: as many corners as its parts have.
        let corners = 0;
        for (const part of ambient.transport.children) {
            if (!part.isMesh) continue;
            const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
            corners += g.getAttribute('position').count;
        }
        expect(view.convoy.geometry.getAttribute('position').count).toBe(corners);
        // Where a part's corner is on the transport, it is on each copy.
        const list = convoyAt(5, L.card, CONFIG);
        view.sync(list);
        expect(view.convoy.count).toBe(5);
        expect(view.convoy.visible).toBe(true);
        const matrix = new THREE.Matrix4();
        list.forEach((craft, i) => {
            view.convoy.getMatrixAt(i, matrix);
            const at = new THREE.Vector3().setFromMatrixPosition(matrix);
            expect(at.toArray()).toEqual(craft.point.map((v) => expect.closeTo(v, 3)));
            const scale = new THREE.Vector3().setFromMatrixScale(matrix);
            expect(scale.x).toBeCloseTo(CONFIG.ambient.pieces.transport.scale, 6);
            // Its nose along its way, as the background's own flies.
            const nose = new THREE.Vector3(0, 0, 1).transformDirection(matrix);
            const way = new THREE.Vector3(Math.sin(craft.heading) * Math.cos(craft.climb), Math.sin(craft.climb), Math.cos(craft.heading) * Math.cos(craft.climb));
            expect(nose.dot(way)).toBeCloseTo(1, 6);
        });
        expect(view.state().convoy).toBe(5);
        view.sync([]);
        expect(view.convoy.visible).toBe(false);
        expect(view.state().convoy).toBe(0);
    });

    test('THE WASH: shown only while it covers anything, its opacity, its color as a property, and its sheet moved up by a transform', async () => {
        const { createAmbientView } = await import('../www/titan/js/ambientview.js');
        const { createFinaleView } = await import('../www/titan/js/finaleview.js');
        const scene = new THREE.Scene();
        const wash = element();
        const sheet = element();
        const view = createFinaleView(scene, CONFIG, { template: createAmbientView(scene, CONFIG).transport, wash, sheet });
        view.washTo({ opacity: 0.5, rise: 0.25 }, [0.5, 0.4, 0.3]);
        expect(wash.classList.contains('visible')).toBe(true);
        expect(wash.style.opacity).toBe('0.500');
        expect(wash.style.custom['--wash']).toBe('rgb(128, 102, 77)');
        expect(sheet.style.transform).toBe('translateY(75.00%)');
        view.reset();
        expect(wash.classList.contains('visible')).toBe(false);
        expect(view.state()).toEqual({ convoy: 0, wash: { opacity: 0, rise: 0 } });
    });
});

describe('the loss on the page', () => {
    let dom;
    let main;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        if (dom) dom.uninstall();
        dom = null;
    });

    async function boot({ search = '?ending=lost', reduced = false } = {}) {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'localhost', search });
        dom.windowStub.matchMedia = (media) => ({ media, matches: reduced && /reduced-motion/.test(media) });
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
    const felled = () => Math.min(CONFIG.qa.ending.felled, CONFIG.waves.easy.length - 1);

    test('THE BLOW THAT ENDS THE LINE BEGINS THE SHOT: a titan at the line, the felled counted, the buttons gone, the HUD fading, the mouse handed back, and Skip up and focused', async () => {
        await boot();
        play(1 / 60);
        const s = main.getState();
        expect(s).toMatchObject({ phase: 'lost', card: null });
        expect(s.ending).toMatchObject({ kind: 'lost', n: felled(), over: false, held: false, calm: false });
        expect(s.run.felled).toBe(felled());
        for (const id of ['fire-btn', 'zoom-btn', 'pause-btn', 'sound-btn']) expect([id, shown(id)]).toEqual([id, false]);
        expect(dom.el('game-hud').classList.contains('ending')).toBe(true);
        expect(shown('skip-ending-btn')).toBe(true);
        expect(dom.documentStub.activeElement).toBe(dom.el('skip-ending-btn'));
        expect(cardsUp()).toEqual([]);
    });

    test('THE MOUNT GIVES WAY UNDER THE DUST: heard once, the wash up, the dust thrown over the line, and the trench empty once it is thick', async () => {
        await boot();
        play(1 / 60);
        const standing = main.getState().soldiers.standing;
        expect(standing).toBeGreaterThan(0);
        const thrown = main.getState().motes.emitted;
        play(L.tip.at + L.tip.seconds);
        let s = main.getState();
        expect(s.ending.heard).toBe(1);
        expect(Math.abs(s.ending.roll)).toBeGreaterThan(5 * DEG);
        expect(shown('dust-wash')).toBe(true);
        expect(Number(dom.el('dust-wash').style.opacity)).toBeGreaterThan(0.3);
        expect(dom.el('dust-wash').style.getPropertyValue('--wash')).toMatch(/^rgb\(\d+, \d+, \d+\)$/);
        expect(s.soldiers.standing).toBe(standing);
        play(L.crews - (L.tip.at + L.tip.seconds) + 0.05);
        s = main.getState();
        expect(s.ending.emptied).toBe(true);
        expect(s.soldiers.standing).toBe(0);
        play(L.bank.at[1] + L.bank.jitter);
        s = main.getState();
        expect(s.ending.dust).toBe(L.bank.count);
        expect(s.motes.emitted - thrown).toBeGreaterThanOrEqual(L.bank.count);
        expect(s.ending.heard).toBe(1);
    });

    test('THE TITANS LEFT EASE TO STANDING where they are, on the page\'s own rules', async () => {
        await boot();
        play(1 / 60);
        play(CONFIG.gait.settle + 0.2);
        const sim = main.__test__.sim();
        const up = sim.state.titans.filter((t) => isLiving(t) && t.state !== 'rising');
        expect(up.length).toBeGreaterThan(0);
        for (const t of up) {
            const square = stancePose(t.build, standStance(CONFIG.gait));
            const pose = sim.placed(t).pose;
            for (const [bone, a] of Object.entries(square)) expect(pose[bone].x).toBeCloseTo(a.x || 0, 9);
        }
    });

    test('WHAT IT WAS FOR, AND THE CARD OVER IT: the convoy up, as many as were felled, and the card says so', async () => {
        await boot();
        play(1 / 60);
        play(L.card + 0.05);
        const s = main.getState();
        expect(s.finale.convoy).toBe(felled());
        expect(cardsUp()).toEqual(['end']);
        expect(dom.el('end-card').classList.contains('arriving')).toBe(true);
        expect(dom.el('end-title').textContent).toBe('The line fell');
        expect(dom.el('end-summary').textContent).toContain(`${felled()} transports got away`);
        expect(s.ending).toMatchObject({ over: true, weather: s.weather, clearing: 0 });
        expect(shown('skip-ending-btn')).toBe(false);
        // The card stays over the last frame.
        const t = s.ending.t;
        play(1);
        expect(main.getState().ending.t).toBe(t);
    });

    test('NONE FELLED: no convoy, and the card sooner', async () => {
        await boot({ search: '?ending=lost&felled=0' });
        play(1 / 60);
        expect(main.getState().ending.n).toBe(0);
        play(L.cardNone + 0.05);
        expect(cardsUp()).toEqual(['end']);
        expect(main.getState().finale.convoy).toBe(0);
        expect(dom.el('end-summary').textContent).toContain('No transport got away');
        // And Skip goes to that sooner moment.
        dom.uninstall();
        await boot({ search: '?ending=lost&felled=0' });
        play(0.5);
        dom.el('skip-ending-btn').click();
        expect(main.getState().ending.t).toBe(L.cardNone);
    });

    test('SKIP, OR ESCAPE, GOES STRAIGHT TO THE CARD over the last frame: the convoy up, the dust as old as it would be', async () => {
        for (const how of ['button', 'escape']) {
            await boot();
            play(0.5);
            if (how === 'button') dom.el('skip-ending-btn').click();
            else key('Escape');
            expect([how, cardsUp()]).toEqual([how, ['end']]);
            const s = main.getState();
            expect(s.ending).toMatchObject({ over: true, emptied: true });
            expect(s.finale.convoy).toBe(felled());
            expect(s.ending.launched).toBe(s.ending.groups);
            dom.uninstall();
            dom = null;
        }
    });

    test('PLAY AGAIN AND CHANGE DIFFICULTY LEAVE IT BEHIND: no wash, no convoy, the trench manned, the HUD whole', async () => {
        await boot();
        play(L.card + 0.1);
        dom.el('again-btn').click();
        play(1 / 60);
        let s = main.getState();
        expect(s).toMatchObject({ phase: 'playing', ending: null });
        expect(shown('dust-wash')).toBe(false);
        expect(s.finale.convoy).toBe(0);
        expect(s.soldiers.standing).toBe(s.soldiers.soldiers);
        expect(dom.el('game-hud').classList.contains('ending')).toBe(false);
        dom.uninstall();
        await boot();
        play(1);
        dom.el('skip-ending-btn').click();
        dom.el('end-level-btn').click();
        s = main.getState();
        expect(s).toMatchObject({ phase: 'briefing', ending: null });
        expect(shown('dust-wash')).toBe(false);
    });

    test('UNDER REDUCED MOTION, A STILL: no dust thrown, the wash faded up, the mount still heard, and the card at the old moment', async () => {
        await boot({ reduced: true });
        play(1 / 60);
        expect(main.getState().ending).toMatchObject({ calm: true, dust: 0 });
        expect(dom.el('game-hud').classList.contains('ended')).toBe(true);
        play(L.calm.wash[1] + 0.05);
        expect(shown('dust-wash')).toBe(true);
        expect(Number(dom.el('dust-wash').style.opacity)).toBeCloseTo(L.calm.thick, 2);
        expect(main.getState().ending.heard).toBe(1);
        expect(main.getState().soldiers.standing).toBe(0);
        play(L.calm.card - L.calm.wash[1]);
        expect(cardsUp()).toEqual(['end']);
        expect(main.getState().finale.convoy).toBe(0);
        // Skip goes to the old moment too.
        dom.uninstall();
        await boot({ reduced: true });
        play(0.5);
        dom.el('skip-ending-btn').click();
        expect(main.getState().ending.t).toBe(L.calm.card);
    });

    test('THE BACKGROUND\'S OWN TRANSPORT IS NOT DRAWN BESIDE THE CONVOY once the dust is up, though it still flies; before then it is', async () => {
        await boot();
        let before = 0;
        let after = 0;
        for (let i = 0; i < Math.round((L.card + 0.5) * 60); i++) {
            main.frame(1 / 60);
            const s = main.getState();
            if (!s.ambient.flying.includes('transport')) continue;
            if (s.ending && s.ending.emptied) {
                after += 1;
                expect(s.ambient.transport).toBe(false);
            } else {
                before += 1;
                expect(s.ambient.transport).toBe(true);
            }
        }
        expect(before).toBeGreaterThan(0);
        expect(after).toBeGreaterThan(0);
    });

    test('THE RAIN LETS UP UNDER THE DUST, as drawn: falling as the shot begins, less while the wash is thick, gone before it thins, and back for the next run', async () => {
        const middle = (L.rain[0] + L.rain[1]) / 2;
        await boot({ search: '?ending=lost&weather=1' });
        play(1 / 60);
        let s = main.getState();
        expect(s.storm.raining).toBe(true);
        const start = s.storm.falling;
        expect(start).toBeGreaterThan(0.9);
        play(middle);
        s = main.getState();
        expect(s.storm.falling).toBeGreaterThan(0.05);
        expect(s.storm.falling).toBeLessThan(start - 0.05);
        play(L.rain[1] - middle + 0.05);
        s = main.getState();
        expect(s.storm).toMatchObject({ raining: false, falling: 0 });
        expect(s.ending.wash.opacity).toBeGreaterThanOrEqual(L.wash.thick - 1e-9);
        play(L.card);
        expect(cardsUp()).toEqual(['end']);
        expect(main.getState().storm.raining).toBe(false);
        // The next run's storm rains as the arc has it.
        dom.el('again-btn').click();
        play(1 / 60);
        s = main.getState();
        expect(s).toMatchObject({ phase: 'playing', ending: null });
        expect(s.storm.raining).toBe(true);
        expect(s.storm.falling).toBeGreaterThan(0.9);
    });

    test('A WIN AND A LOSS IN THE SAME STEP IS THE WIN\'S SHOT', async () => {
        await boot({ search: '?ending=won' });
        main.__test__.sim().state.health = 0;
        play(1 / 60);
        expect(main.getState()).toMatchObject({ phase: 'won' });
        expect(main.getState().ending.kind).toBe('won');
    });

    test('?ending=lost&at=3 HOLDS IT THERE until Skip goes on to the card; and not from the public site', async () => {
        await boot({ search: '?ending=lost&at=3' });
        const held = main.getState();
        expect(held.ending.t).toBeCloseTo(3, 1);
        expect(held.ending).toMatchObject({ held: true, over: false, kind: 'lost' });
        play(1);
        expect(main.getState().ending.t).toBe(held.ending.t);
        dom.el('skip-ending-btn').click();
        expect(cardsUp()).toEqual(['end']);
        dom.uninstall();
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'www.scenexp.com', search: '?ending=lost' });
        jest.resetModules();
        main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        expect(main.getState()).toMatchObject({ phase: 'intro', ending: null, run: null });
    });
});
