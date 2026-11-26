// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The sky and the far horizon (www/titan/js/backdrop.js, backdropview.js):
 * the sun, the cloud deck, the smoke over the city, the hills, the bridge
 * and the port.
 *
 * All of it is scenery, and the ways scenery goes wrong are what is held
 * here: a cloud between the gun and a titan's head, a cloud cut off by the
 * lens's far plane, a cloud that jumps as it goes round, smoke that pops at
 * the top of its climb, a hill floating over the water, a bridge with a
 * deck across its own gap, a thing so dark that a titan in front of it is
 * lost, and anything at all that stands where a titan walks.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const B = await import('../www/titan/js/backdrop.js');
const { lookAt, flashed } = await import('../www/titan/js/weather.js');
const { fireSpots } = await import('../www/titan/js/skyline.js');
const { landHalf } = await import('../www/titan/js/world.js');
const { fovFor, acrossFor } = await import('../www/titan/js/stage.js');

const DEG = Math.PI / 180;
const K = CONFIG.backdrop;
const EYE = CONFIG.seat.eyeHeight;
const tallest = Math.max(...Object.values(CONFIG.titans.kinds).map((kind) => kind.height));
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const hex3 = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

describe('the sun', () => {
    test('it hangs where the scene\'s light comes from, inside the lens\'s reach, and above the hills', () => {
        const sun = B.sunPlace(CONFIG);
        const [x, y, z] = sun.point;
        expect(Math.atan2(x, -z)).toBeCloseTo(CONFIG.light.sun.bearing, 9);
        expect(Math.atan2(y - EYE, Math.hypot(x, z))).toBeCloseTo(CONFIG.light.sun.elevation, 9);
        expect(Math.hypot(x, y - EYE, z) + sun.radius).toBeLessThan(CONFIG.lens.far);
        // A few degrees across: a sun, and not a spot or a wall.
        const across = 2 * Math.atan(sun.radius / K.sun.range) / DEG;
        expect(across).toBeGreaterThan(2.5);
        expect(across).toBeLessThan(7);
        // Its lower edge clears the highest hill.
        const low = CONFIG.light.sun.elevation / DEG - across / 2;
        for (const ridge of K.hills.ridges) expect(low).toBeGreaterThan(Math.atan2(ridge.height[1] - EYE, ridge.range) / DEG);
        // And every ring of glare is fainter than the one inside it.
        const shares = [K.sun.opacity, ...K.sun.halo.map((ring) => ring[1])];
        for (let i = 1; i < shares.length; i++) expect(shares[i]).toBeLessThan(shares[i - 1]);
    });

    test('it is whole at dusk, goes as the overcast closes, and is gone before the storm is', () => {
        expect(B.sunShare(0, K.sun)).toBe(1);
        expect(B.sunShare(1, K.sun)).toBe(0);
        expect(B.sunShare(K.sun.fade[1], K.sun)).toBe(0);
        let last = 1;
        for (let dark = 0; dark <= 1.0001; dark += 0.05) {
            const share = B.sunShare(dark, K.sun);
            expect(share).toBeLessThanOrEqual(last + 1e-12);
            last = share;
        }
    });
});

describe('the sky\'s own colors', () => {
    const dusk = lookAt(0, CONFIG);
    const storm = lookAt(1, CONFIG);

    test('a tone is between the horizon\'s color and the zenith\'s, and a shade of that', () => {
        expect(B.skyTone(dusk, 0)).toEqual(dusk.fog);
        expect(B.skyTone(dusk, 1)).toEqual(dusk.zenith);
        const half = B.skyTone(dusk, 0.5, 0.8);
        half.forEach((v, i) => expect(v).toBeCloseTo((dusk.fog[i] + dusk.zenith[i]) / 2 * 0.8, 12));
    });

    test('NOTHING IN THE SKY IS AS DARK AS THE STONE, at dusk, in the storm, or in a flash', () => {
        const stone = lum(hex3(CONFIG.titans.look.stone));
        const looks = [dusk, lookAt(0.5, CONFIG), flashed(storm, 0.7, CONFIG.weather)];
        const tones = (look) => [
            B.skyTone(look, K.clouds.low.mix, K.clouds.low.shade), B.skyTone(look, K.clouds.high.mix, K.clouds.high.shade),
            ...K.hills.ridges.map((ridge) => B.skyTone(look, K.hills.mix, ridge.tone * (1 - K.hills.shade)))
        ];
        // At dusk, against the stone's own color, which is as light as a
        // titan is ever drawn.
        for (const tone of tones(dusk)) expect(lum(tone)).toBeGreaterThan(stone * 1.5);
        // And in every light, never darker than half the sky itself: a
        // titan in that light is far darker than that.
        for (const look of looks) {
            for (const tone of tones(look)) expect(lum(tone)).toBeGreaterThan(lum(look.fog) * 0.5);
        }
        // And each is DARKER than the sky it is seen against, or it would
        // not be seen at all: by a tenth at least.
        for (const look of [dusk, storm]) {
            for (const tone of tones(look)) expect(lum(tone)).toBeLessThan(lum(look.fog) * 0.92);
        }
        // They go dark with the storm, as the sky does.
        expect(lum(tones(storm)[0])).toBeLessThan(lum(tones(dusk)[0]) * 0.6);
    });
});

describe('the cloud deck', () => {
    const clouds = B.cloudSpots(K.clouds);

    test('the same deck every time, as many clouds as asked for, in both layers and all three fields', () => {
        expect(clouds).toHaveLength(K.clouds.count);
        expect(B.cloudSpots(K.clouds)).toEqual(clouds);
        expect(B.cloudSpots(K.clouds, K.clouds.mobile)).toHaveLength(K.clouds.mobile);
        expect(new Set(clouds.map((cloud) => cloud.deck))).toEqual(new Set(['low', 'high']));
        for (const field of K.clouds.fields) expect(clouds.filter((cloud) => cloud.field === field).length).toBeGreaterThan(3);
        // And a phone's fewer clouds are still in all three.
        const few = B.cloudSpots(K.clouds, K.clouds.mobile);
        for (const field of K.clouds.fields) expect(few.filter((cloud) => cloud.field === field).length).toBeGreaterThan(1);
        for (const cloud of clouds) {
            expect(cloud.lumps.length).toBeGreaterThanOrEqual(K.clouds.lumps[0]);
            expect(cloud.lumps.length).toBeLessThanOrEqual(K.clouds.lumps[1]);
        }
    });

    test('NO CLOUD IS EVER NEAR A TITAN: the lowest is over twice as high as the apex stands, and none comes within a kilometer of the gun', () => {
        expect(K.clouds.height[0]).toBeGreaterThan(tallest * 2);
        const span = 4500;
        let highest = 0;
        let nearest = Infinity;
        for (const cloud of clouds) {
            for (let carried = 0; carried <= span; carried += 60) {
                const now = B.cloudAt(cloud, carried, K.clouds);
                if (now.scale < 0.02) continue;
                for (const lump of cloud.lumps) {
                    const at = B.lumpAt(cloud, lump, now);
                    const [x, , z] = at.point;
                    const y = at.point[1] - at.size[1] / 2;
                    expect(y).toBeGreaterThan(tallest * 2);
                    nearest = Math.min(nearest, Math.hypot(x, z));
                    highest = Math.max(highest, Math.atan2(y - EYE, Math.hypot(x, z)) / DEG);
                }
            }
        }
        expect(nearest).toBeGreaterThan(900);
        // The apex's head at the line is 53 degrees up, and a walker's 44.
        expect(highest).toBeLessThan(42);
        // But the deck IS over the city: some of it within 25 degrees of
        // the horizon, dead ahead.
        const ahead = clouds.filter((cloud) => Math.abs(Math.atan2(cloud.x, -cloud.z)) < 30 * DEG && Math.atan2(cloud.y, Math.hypot(cloud.x, cloud.z)) < 25 * DEG);
        expect(ahead.length).toBeGreaterThan(4);
    });

    test('NO CLOUD IS CUT OFF BY THE LENS: every corner of every lump, wherever the wind has carried it, is inside its reach', () => {
        let furthest = 0;
        for (const cloud of clouds) {
            for (let carried = 0; carried <= 4500; carried += 90) {
                const now = B.cloudAt(cloud, carried, K.clouds);
                for (const lump of cloud.lumps) {
                    const at = B.lumpAt(cloud, lump, now);
                    const reach = Math.hypot(at.size[0], at.size[2]) / 2;
                    furthest = Math.max(furthest, Math.hypot(at.point[0], at.point[1] - EYE, at.point[2]) + reach);
                }
            }
        }
        expect(furthest).toBeLessThan(CONFIG.lens.far);
        expect(furthest).toBeGreaterThan(2000);
    });

    test('A CLOUD GOES ROUND ITS FIELD WITHOUT A JUMP: it is nothing at either edge, whole in the middle, and moves the way the wind blows', () => {
        for (const cloud of clouds.slice(0, 12)) {
            const [lo, hi] = cloud.field.x;
            let last = B.cloudAt(cloud, 0, K.clouds);
            let wrapped = 0;
            for (let carried = 1; carried < hi - lo; carried += 1) {
                const now = B.cloudAt(cloud, carried, K.clouds);
                expect(now.x).toBeGreaterThanOrEqual(lo);
                expect(now.x).toBeLessThan(hi);
                if (now.x < last.x) {
                    // It went round: and was drawn as nothing on both sides of it.
                    wrapped += 1;
                    expect(last.scale).toBeLessThan(0.001);
                    expect(now.scale).toBeLessThan(0.001);
                } else {
                    expect(now.x - last.x).toBeCloseTo(1, 6);
                    // And its size never steps.
                    expect(Math.abs(now.scale - last.scale)).toBeLessThan(0.01);
                }
                last = now;
            }
            expect(wrapped).toBe(1);
            const mid = B.cloudAt({ ...cloud, x: (lo + hi) / 2 }, 0, K.clouds);
            expect(mid.scale).toBe(1);
        }
        // A harder wind is a faster deck, and still air still moves it.
        expect(B.cloudSpeed(0, K.clouds)).toBeGreaterThan(0);
        expect(B.cloudSpeed(1, K.clouds)).toBeGreaterThan(B.cloudSpeed(0, K.clouds) * 2);
        expect(B.cloudSpeed(7, K.clouds)).toBe(B.cloudSpeed(1, K.clouds));
    });

    test('A CLOUD LIES ACROSS THE VIEW, NOT DOWN IT: seen from the seat, every one is far wider than it is deep', () => {
        // Its body, as the seat sees it, wherever the wind has carried it:
        // nearly all of its length is across the line of sight. A streak,
        // not a lump.
        for (const cloud of clouds) {
            for (const carried of [0, 700, 1900, 3100]) {
                const now = B.cloudAt(cloud, carried, K.clouds);
                if (now.scale < 0.05) continue;
                const body = B.lumpAt(cloud, cloud.lumps[0], now);
                const far = Math.hypot(body.point[0], body.point[2]);
                const toward = [body.point[0] / far, body.point[2] / far];
                // The long axis of a lump turned by `turn` about the upright.
                const long = [Math.cos(body.turn), -Math.sin(body.turn)];
                const across = Math.abs(long[0] * -toward[1] + long[1] * toward[0]) * body.size[0];
                expect(across).toBeGreaterThan(body.size[0] * 0.95);
                // And it is many times as long as it is thick.
                expect(across / body.size[1]).toBeGreaterThan(5);
            }
        }
    });
});

describe('the smoke over the city', () => {
    const plumes = B.plumeSpots(CONFIG);
    const P = K.plumes;

    test('a column stands on a burning tower, behind every lane, and climbs well over the skyline', () => {
        expect(plumes).toHaveLength(P.count);
        expect(B.plumeSpots(CONFIG)).toEqual(plumes);
        const fires = fireSpots(CONFIG);
        for (const plume of plumes) {
            const on = fires.some((fire) => Math.hypot(fire.range * Math.sin(fire.bearing) - plume.at[0], -fire.range * Math.cos(fire.bearing) - plume.at[2]) < 1e-6);
            expect(on).toBe(true);
            // Beyond where any titan is released, so never in front of one.
            expect(Math.hypot(plume.at[0], plume.at[2])).toBeGreaterThan(CONFIG.stages.release);
            expect(plume.tall).toBeGreaterThanOrEqual(P.height[0]);
            expect(plume.tall).toBeLessThanOrEqual(P.height[1]);
        }
        // No two on the same tower.
        expect(new Set(plumes.map((plume) => `${plume.at[0]},${plume.at[2]}`)).size).toBe(plumes.length);
    });

    test('A PUFF COMES IN AT THE FOOT AND IS GONE BY THE TOP, so the column never pops: and it swells and leans downwind as it climbs', () => {
        const plume = plumes[0];
        const period = 1 / (P.rate * plume.pace);
        let last = null;
        let wraps = 0;
        for (let i = 0; i <= 400; i++) {
            const time = period * 1.5 * i / 400;
            const now = B.plumeLump(plume, 0, time, 0.5, P);
            expect(now.strength).toBeGreaterThanOrEqual(0);
            expect(now.strength).toBeLessThanOrEqual(1);
            expect(now.point[1]).toBeGreaterThanOrEqual(plume.at[1] - 1e-9);
            expect(now.point[1]).toBeLessThanOrEqual(plume.at[1] + plume.tall);
            if (last && now.point[1] < last.point[1]) {
                // Back to the foot: nothing of it showed on either side.
                wraps += 1;
                expect(last.strength).toBeLessThan(0.02);
                expect(now.strength).toBeLessThan(0.02);
            } else if (last) {
                expect(now.size).toBeGreaterThanOrEqual(last.size - 1e-9);
                expect(Math.abs(now.strength - last.strength)).toBeLessThan(0.08);
            }
            last = now;
        }
        expect(wraps).toBeGreaterThanOrEqual(1);
        // At some moment a puff shows all of itself.
        const seen = Array.from({ length: P.lumps }, (_, i) => B.plumeLump(plume, i, 3, 0.5, P).strength);
        expect(Math.max(...seen)).toBeGreaterThan(0.95);
        // The puffs of a column are spread up it, and overlap: no gaps.
        const heights = Array.from({ length: P.lumps }, (_, i) => B.plumeLump(plume, i, 3, 0.5, P)).sort((a, b) => a.point[1] - b.point[1]);
        for (let i = 1; i < heights.length; i++) expect(heights[i].point[1] - heights[i - 1].point[1]).toBeLessThan(heights[i].size * 0.9);
        // Downwind is +X, and more of it in more wind and higher up. (The
        // same puff at the same height, in a full wind and in none, so its
        // own sway is taken off.)
        const blown = (share) => B.plumeLump({ ...plume, phase: 0 }, 0, period * share, 1, P).point[0]
            - B.plumeLump({ ...plume, phase: 0 }, 0, period * share, 0, P).point[0];
        expect(blown(0.4)).toBeGreaterThan(20);
        expect(blown(0.8)).toBeGreaterThan(blown(0.4) * 3);
        // And in still air it still leans a little: smoke is never a pole.
        const still = (share) => B.plumeLump({ ...plume, phase: 0 }, 0, period * share, 0, P).point[0] - plume.at[0];
        expect(still(0.9)).toBeGreaterThan(P.width[1] * 0.25);
    });

    test('where the smoke lies thickest it leaves the sky about as dark as the city, and no darker', () => {
        const removed = hex3(P.color);
        // Three puffs over each other is as thick as a column gets.
        const left = removed.map((share) => (1 - share) ** 3);
        const dusk = lookAt(0, CONFIG).fog;
        const behind = lum(dusk.map((v, i) => v * left[i]));
        expect(behind).toBeGreaterThan(lum(hex3(CONFIG.titans.look.stone)) * 1.4);
        expect(behind).toBeLessThan(lum(dusk) * 0.75);
    });
});

describe('the hills', () => {
    const H = K.hills;

    test('two ridges round the gun, the further one taller and paler, covering the widest view at either limit', () => {
        expect(H.ridges).toHaveLength(2);
        const [far, near] = H.ridges;
        expect(far.range).toBeGreaterThan(near.range);
        expect(far.height[1]).toBeGreaterThan(near.height[1]);
        expect(far.tone).toBeGreaterThan(near.tone);
        const widest = CONFIG.seat.yawLimit / DEG + acrossFor(2.4, fovFor(2.4, CONFIG.lens)) / 2;
        expect(-H.from / DEG).toBeGreaterThan(widest);
        expect(H.to / DEG).toBeGreaterThan(widest);
        // Beyond the furthest tower of the city, and inside the lens's reach.
        for (const ridge of H.ridges) {
            expect(ridge.range).toBeGreaterThan(2400);
            expect(Math.hypot(ridge.range, ridge.height[1])).toBeLessThan(CONFIG.lens.far);
        }
    });

    test('a ridge is the same every time, between its two heights, and is a line that rises and falls', () => {
        for (const ridge of H.ridges) {
            const line = B.ridgeLine(ridge, H);
            expect(B.ridgeLine(ridge, H)).toEqual(line);
            expect(line[0].bearing).toBeCloseTo(H.from, 9);
            expect(line[line.length - 1].bearing).toBeCloseTo(H.to, 9);
            const heights = line.map((point) => point.height);
            for (const h of heights) {
                expect(h).toBeGreaterThanOrEqual(ridge.height[0]);
                expect(h).toBeLessThanOrEqual(ridge.height[1]);
            }
            // It uses most of its range, and turns many times.
            expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan((ridge.height[1] - ridge.height[0]) * 0.5);
            let turns = 0;
            for (let i = 2; i < heights.length; i++) if ((heights[i] - heights[i - 1]) * (heights[i - 1] - heights[i - 2]) < 0) turns += 1;
            expect(turns).toBeGreaterThan(20);
        }
    });

    test('NO HILL FLOATS: its foot is under the water, every corner is on its circle, and no top is higher than the sun is low', () => {
        expect(H.foot).toBeLessThan(CONFIG.sea.level - 20);
        for (const ridge of H.ridges) {
            const solid = B.ridgeSolid(ridge, H);
            expect(solid.positions.length % 9).toBe(0);
            expect(solid.shades).toHaveLength(solid.positions.length);
            let low = Infinity;
            let high = -Infinity;
            for (let i = 0; i < solid.positions.length; i += 3) {
                expect(Math.hypot(solid.positions[i], solid.positions[i + 2])).toBeCloseTo(ridge.range, 2);
                low = Math.min(low, solid.positions[i + 1]);
                high = Math.max(high, solid.positions[i + 1]);
            }
            expect(low).toBe(H.foot);
            expect(high).toBeLessThanOrEqual(ridge.height[1]);
            expect(high).toBeGreaterThan(ridge.height[0]);
            // Each triangle is one shade, and no shade is brighter than the ridge's own.
            for (let i = 0; i < solid.shades.length; i += 9) {
                const face = solid.shades.slice(i, i + 9);
                expect(new Set(face).size).toBe(1);
                expect(face[0]).toBeLessThanOrEqual(ridge.tone + 1e-6);
                expect(face[0]).toBeGreaterThan(ridge.tone * (1 - H.shade) - 1e-6);
            }
        }
    });
});

describe('the bridge and the port', () => {
    let THREE;
    let V;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        V = await import('../www/titan/js/landmarkview.js');
    });
    afterAll(() => { delete globalThis.THREE; });

    const boundsOf = (parts) => {
        const geometry = V.solidOf(parts, 0xffffff);
        geometry.computeBoundingBox();
        return geometry.boundingBox;
    };

    test('the bridge is as long and as tall as the config says, and stands in the water', () => {
        const b = K.bridge;
        const box = boundsOf(B.bridgeParts(b));
        expect(box.max.x - box.min.x).toBeCloseTo(b.length, 3);
        expect(box.max.y).toBeCloseTo(b.tower, 3);
        expect(box.min.y).toBeCloseTo(-b.foot, 3);
        expect(box.max.z - box.min.z).toBeLessThan(b.width + b.leg + 1);
    });

    test('THE BRIDGE IS BROKEN: no deck crosses the gap, something hangs into it from each side, and no stay holds up deck that is not there', () => {
        const b = K.bridge;
        const parts = B.bridgeParts(b);
        const level = parts.filter((part) => part.turn[2] === 0 && Math.abs(part.at[1] - b.deck) < 1e-9);
        expect(level).toHaveLength(2);
        for (const part of level) {
            const from = part.at[0] - part.size[0] / 2;
            const to = part.at[0] + part.size[0] / 2;
            expect(to <= b.gap[0] + 1e-9 || from >= b.gap[1] - 1e-9).toBe(true);
        }
        // What hangs: a slab the deck's own width, tipped, its middle inside the gap and under the deck.
        const hanging = parts.filter((part) => part.turn[2] !== 0 && part.size[2] === b.width);
        expect(hanging).toHaveLength(2);
        for (const part of hanging) {
            expect(part.at[0]).toBeGreaterThan(b.gap[0]);
            expect(part.at[0]).toBeLessThan(b.gap[1]);
            expect(part.at[1]).toBeLessThan(b.deck);
        }
        // The two do not meet: there is still a gap.
        const reach = hanging.map((part) => Math.cos(part.turn[2]) * part.size[0]);
        expect(Math.abs(reach[0]) + Math.abs(reach[1])).toBeLessThan(b.gap[1] - b.gap[0]);
        // The stays: thin, tipped, and each one's foot on deck that stands.
        const stays = parts.filter((part) => part.size[1] === b.cable);
        expect(stays.length).toBeGreaterThan(20);
        for (const stay of stays) {
            const tower = b.towers.reduce((best, x) => (Math.abs(x - stay.at[0]) < Math.abs(best - stay.at[0]) ? x : best));
            const foot = tower + (stay.at[0] - tower) * 2;
            expect(foot <= b.gap[0] || foot >= b.gap[1]).toBe(true);
            expect(Math.abs(foot)).toBeLessThanOrEqual(b.length / 2);
        }
        // And both towers are on deck that stands.
        for (const x of b.towers) expect(x <= b.gap[0] || x >= b.gap[1]).toBe(true);
    });

    test('the port is a quay with a row of cranes, the last one down, and stacks behind them', () => {
        const p = K.port;
        const parts = B.portParts(p);
        expect(B.portParts(p)).toEqual(parts);
        const box = boundsOf(parts);
        // As tall as a crane's frame, and as long as its quay.
        // (A stay's corner stands a hair over the top of the frame it is tied to.)
        expect(box.max.y).toBeGreaterThan(p.top + p.crane.tall + p.crane.frame - 0.01);
        expect(box.max.y).toBeLessThan(p.top + p.crane.tall + p.crane.frame + 2);
        expect(box.max.z - box.min.z).toBeCloseTo(p.quay[2], 3);
        // The booms reach out over the water, past the quay's own edge.
        expect(box.min.x).toBeLessThan(-p.quay[0] / 2 - p.crane.boom * 0.5);
        const booms = parts.filter((part) => part.size[0] === p.crane.boom);
        expect(booms).toHaveLength(p.cranes.length);
        expect(booms.filter((boom) => boom.turn[2] !== 0)).toHaveLength(1);
        // Every boom is out over the water (toward -x), not back over the stacks.
        for (const boom of booms) expect(boom.at[0]).toBeLessThan(-p.quay[0] / 2);
        expect(booms[booms.length - 1].turn[2]).toBe(p.crane.fallen);
        // Containers, in more than one color, none higher than a crane's legs.
        const stacks = parts.filter((part) => part.color !== null && p.stack.colors.includes(part.color));
        expect(stacks.length).toBeGreaterThan(20);
        expect(new Set(stacks.map((part) => part.color)).size).toBeGreaterThan(2);
        for (const stack of stacks) expect(stack.at[1] + stack.size[1] / 2).toBeLessThan(p.top + p.crane.tall);
    });

    test('NEITHER STANDS WHERE A TITAN WALKS, OR BETWEEN THE GUN AND ONE: both are out over the bay, past the outermost lane, and far off', () => {
        const outer = Math.max(...CONFIG.lanes.map((lane) => Math.abs(lane.to)));
        // The bridge's whole length, as the page stands it.
        const b = K.bridge;
        for (let along = -b.length / 2; along <= b.length / 2; along += 25) {
            const x = b.x + Math.cos(b.turn) * along;
            const z = b.z - Math.sin(b.turn) * along;
            expect(Math.hypot(x, z)).toBeGreaterThan(CONFIG.stages.release);
            expect(Math.abs(Math.atan2(x, -z))).toBeGreaterThan(outer);
            if (-z > 0 && -z < CONFIG.world.spit.shore) expect(-x).toBeGreaterThan(landHalf(-z, -1, CONFIG) + 300);
        }
        // The port's quay, corner to corner, turned as the page turns it.
        const p = K.port;
        for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
                const lx = sx * (p.quay[0] / 2 + p.crane.boom);
                const lz = sz * p.quay[2] / 2;
                const x = p.x + lx * Math.cos(p.turn) + lz * Math.sin(p.turn);
                const z = p.z - lx * Math.sin(p.turn) + lz * Math.cos(p.turn);
                expect(Math.abs(Math.atan2(x, -z))).toBeGreaterThan(outer + 5 * DEG);
                expect(Math.hypot(x, z)).toBeGreaterThan(380);
                if (-z > 0 && -z < CONFIG.world.spit.shore) expect(x).toBeGreaterThan(landHalf(-z, 1, CONFIG) + 40);
            }
        }
        // Each is in the view at the gun's limit on its own side.
        const edge = CONFIG.seat.yawLimit + acrossFor(16 / 9, fovFor(16 / 9, CONFIG.lens)) * DEG / 2;
        expect(-Math.atan2(b.x, -b.z)).toBeGreaterThan(CONFIG.seat.yawLimit - 30 * DEG);
        expect(-Math.atan2(b.x, -b.z)).toBeLessThan(edge);
        expect(Math.atan2(p.x, -p.z)).toBeGreaterThan(CONFIG.seat.yawLimit);
        expect(Math.atan2(p.x, -p.z)).toBeLessThan(edge);
    });

    test('THE VIEW, ON REAL THREE: eight things, each named, the sky\'s own unlit and fading themselves, and the look moves their colors', async () => {
        const { createBackdropView } = await import('../www/titan/js/backdropview.js');
        const scene = new THREE.Scene();
        const view = createBackdropView(scene, CONFIG);
        const names = [];
        scene.traverse((object) => { if (object.material) names.push(object.name); });
        expect(names.sort()).toEqual(['city-plumes', 'clouds-high', 'clouds-low', 'far-bridge', 'far-hills', 'far-port', 'sun-disc', 'sun-halo', 'sun-halo']);
        for (const name of ['city-plumes', 'clouds-high', 'clouds-low', 'far-hills', 'sun-disc']) {
            const material = scene.getObjectByName(name).material;
            expect([name, material.fog, material.userData.selfFog]).toEqual([name, false, true]);
        }
        for (const name of ['far-bridge', 'far-port']) expect(scene.getObjectByName(name).material.fog).toBe(true);
        // The sun is drawn before any other see-through thing, the smoke over it.
        expect(view.discs[0].mesh.renderOrder).toBeLessThan(view.smoke.renderOrder);
        expect(view.smoke.renderOrder).toBeLessThan(1000);
        // Every cloud's lumps are in a deck, and the hills are both ridges.
        expect(view.decks.low.mesh.count + view.decks.high.mesh.count).toBe(B.cloudSpots(K.clouds).reduce((sum, cloud) => sum + cloud.lumps.length, 0));
        expect(view.hills.geometry.getAttribute('position').count).toBeGreaterThan(1000);

        const seen = (color) => color.getHex(THREE.SRGBColorSpace);
        const hexOf = (c) => (Math.round(c[0] * 255) << 16) | (Math.round(c[1] * 255) << 8) | Math.round(c[2] * 255);
        const dusk = lookAt(0, CONFIG);
        view.sync({ time: 0, delta: 0, look: dusk, wind: 0, dark: 0 });
        expect(seen(view.decks.low.mesh.material.color)).toBe(hexOf(B.skyTone(dusk, K.clouds.low.mix, K.clouds.low.shade)));
        expect(seen(view.hills.material.color)).toBe(hexOf(B.skyTone(dusk, K.hills.mix)));
        expect(view.discs[0].mesh.visible).toBe(true);
        expect(view.discs[0].mesh.material.opacity).toBeCloseTo(K.sun.opacity, 9);
        const before = seen(view.decks.high.mesh.material.color);
        const storm = lookAt(1, CONFIG);
        view.sync({ time: 10, delta: 1, look: storm, wind: 1, dark: 1 });
        expect(seen(view.decks.high.mesh.material.color)).not.toBe(before);
        expect(seen(view.decks.high.mesh.material.color)).toBe(hexOf(B.skyTone(storm, K.clouds.high.mix, K.clouds.high.shade)));
        // The storm has no sun, and the wind has carried the deck.
        expect(view.discs.every((disc) => !disc.mesh.visible)).toBe(true);
        expect(view.state().carried).toBeCloseTo(B.cloudSpeed(1, K.clouds), 9);
        // A pause carries nothing.
        view.sync({ time: 10, delta: 0, look: storm, wind: 1, dark: 1 });
        expect(view.state().carried).toBeCloseTo(B.cloudSpeed(1, K.clouds), 9);
        // The sun faces the seat.
        const disc = view.discs[0].mesh;
        disc.updateMatrixWorld(true);
        const facing = new THREE.Vector3(0, 0, 1).transformDirection(disc.matrixWorld);
        const toSeat = new THREE.Vector3(0, EYE, 0).sub(disc.position).normalize();
        expect(facing.dot(toSeat)).toBeCloseTo(1, 6);
        // With the fog on, all of it is put away.
        view.show(false);
        expect(view.group.visible).toBe(false);
        view.show(true);
        expect(view.group.visible).toBe(true);
        // A WON RUN'S CLEAR DAY (TASKS T9b): the clouds go white with it,
        // and the city's smoke thins (its fires burning down), by as much as
        // the day has come, and the storm's look takes both back.
        const smokeAt = () => Array.from(view.smoke.instanceColor.array);
        view.sync({ time: 20, delta: 0, look: dusk, wind: 0.3, dark: 0 });
        const thick = smokeAt();
        const lowDusk = seen(view.decks.low.mesh.material.color);
        const day = lookAt(0, CONFIG, 1);
        view.sync({ time: 20, delta: 0, look: day, wind: 0.3, dark: 0 });
        for (const deck of ['low', 'high']) expect(seen(view.decks[deck].mesh.material.color)).toBe(CONFIG.weather.clear.clouds);
        const thin = smokeAt();
        expect(thick.filter((v) => v > 1e-3).length).toBeGreaterThan(thick.length / 4);
        thick.forEach((v, i) => expect(thin[i]).toBeCloseTo(v * (1 - CONFIG.weather.clear.plumes), 6));
        view.sync({ time: 20, delta: 0, look: lookAt(0, CONFIG, 0.5), wind: 0.3, dark: 0 });
        const half = seen(view.decks.low.mesh.material.color);
        expect(half).not.toBe(lowDusk);
        expect(half).not.toBe(CONFIG.weather.clear.clouds);
        thick.forEach((v, i) => expect(smokeAt()[i]).toBeCloseTo(v * (1 - CONFIG.weather.clear.plumes / 2), 6));
        view.sync({ time: 20, delta: 0, look: dusk, wind: 0.3, dark: 0 });
        expect(seen(view.decks.low.mesh.material.color)).toBe(lowDusk);
        expect(smokeAt()).toEqual(thick);
        // A phone draws fewer clouds and fewer columns.
        const small = createBackdropView(new THREE.Scene(), CONFIG, { mobile: true });
        expect(small.state().clouds).toBe(K.clouds.mobile);
        expect(small.state().plumes).toBe(K.plumes.mobile);
    });
});
