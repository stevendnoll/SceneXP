// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The air strike as it is seen (www/titan/js/airstrike.js, TASKS T3).
 *
 * The rules decide what a strike does (tests/titan-radio). What is held here
 * is the set piece round that one step: a marker that can be found from a
 * low seat, two aircraft that come out of the fog and go back into it, a
 * line of blasts that reads as a line, and the comfort rule kept by the
 * numbers themselves (never more than three blasts in any second, each
 * swelling in and not switching on).
 *
 * The sequence is pure and is asserted on numbers. The view is built on
 * real three.js, since the test stub keeps no positions to read back.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: SHIPPED } = await import('../www/titan/js/config.js');
// THE GAME SHIPS WITH ITS FOG OFF (Steve, 2026-11-24), and the fog is kept:
// `?fog=on` shows it, and the stages of a titan's arrival are still named by
// its distances. So this suite, which is about what the fog does, turns it
// on. What ships is held at the foot of the file.
const CONFIG = { ...SHIPPED, fog: { ...SHIPPED.fog, on: true } };
const {
    pathOf, timesOf, blastsOf, cuesOf, aircraftAt, flareVisibility, flareSize, createStrikeView
} = await import('../www/titan/js/airstrike.js');
const { burstAt } = await import('../www/titan/js/effects.js');
const { visibility } = await import('../www/titan/js/field.js');
const { projectToFrame } = await import('../www/titan/js/hud.js');
const { fovFor } = await import('../www/titan/js/stage.js');

const DEG = Math.PI / 180;
const HZ = CONFIG.sim.hz;
const AIR = CONFIG.radio.air;
const LOOK = CONFIG.airstrike;
const EYE = { x: 0, y: CONFIG.seat.eyeHeight, z: 0 };

/** A strike marked `range` meters out on a bearing, landing at `lands` seconds. */
const strikeAt = (range, bearing = 0, lands = 30) => ({
    x: range * Math.sin(bearing), z: -range * Math.cos(bearing), lands: Math.round(lands * HZ)
});
/** Every marker worth trying: the nearest and farthest the radio allows, and between, across the gun's arc. */
const MARKERS = [];
for (const range of [AIR.nearest, 200, 300, 450, AIR.farthest]) {
    for (const bearing of [-60, -35, -10, 0, 10, 35, 60]) MARKERS.push(strikeAt(range, bearing * DEG));
}
const bearingOf = (x, z) => Math.atan2(x, -z);

describe('the path the aircraft fly', () => {
    test('a unit direction on the plain, turned off the line from the gun by the crossing angle', () => {
        for (const strike of MARKERS) {
            const path = pathOf(strike, CONFIG);
            expect(Math.hypot(path.x, path.z)).toBeCloseTo(1, 12);
            expect(path.range).toBeCloseTo(Math.hypot(strike.x, strike.z), 9);
            // The angle between the way they fly and the way the gun looks at the marker.
            const toward = [strike.x / path.range, strike.z / path.range];
            const between = Math.acos(path.x * toward[0] + path.z * toward[1]);
            expect(between).toBeCloseTo(LOOK.aircraft.crossing, 9);
        }
    });

    test('TOWARD THE MIDDLE OF THE PLAIN: a marker on the right is crossed heading left, and one on the left heading right', () => {
        for (const strike of MARKERS) {
            const path = pathOf(strike, CONFIG);
            const before = bearingOf(strike.x - path.x * 60, strike.z - path.z * 60);
            const after = bearingOf(strike.x + path.x * 60, strike.z + path.z * 60);
            if (strike.x > 1e-9) expect(after).toBeLessThan(before);
            else expect(after).toBeGreaterThan(before);
        }
        // Dead ahead is crossed from the left.
        expect(pathOf(strikeAt(300), CONFIG).x).toBeGreaterThan(0);
        expect(pathOf(strikeAt(300), CONFIG).z).toBeLessThan(0);
    });

    test('a strike is called ten seconds before it lands', () => {
        const times = timesOf(strikeAt(300, 0, 42), CONFIG);
        expect(times.lands).toBeCloseTo(42, 12);
        expect(times.called).toBeCloseTo(42 - AIR.delay, 12);
    });
});

describe('THE LINE OF BLASTS', () => {
    test('five, evenly spaced down the aircraft\'s path, the middle one ON THE MARKER ON THE STEP THE STRIKE LANDS', () => {
        for (const strike of MARKERS) {
            const blasts = blastsOf(strike, CONFIG);
            const path = pathOf(strike, CONFIG);
            const { lands } = timesOf(strike, CONFIG);
            expect(blasts).toHaveLength(5);
            const middle = blasts[2];
            expect(middle.at).toBeCloseTo(lands, 12);
            expect(middle.x).toBeCloseTo(strike.x, 9);
            expect(middle.z).toBeCloseTo(strike.z, 9);
            for (let i = 1; i < blasts.length; i++) {
                const dx = blasts[i].x - blasts[i - 1].x;
                const dz = blasts[i].z - blasts[i - 1].z;
                expect(Math.hypot(dx, dz)).toBeCloseTo(LOOK.blasts.spacing, 9);
                // Each one further down the line of flight, and later.
                expect(dx * path.x + dz * path.z).toBeCloseTo(LOOK.blasts.spacing, 9);
                expect(blasts[i].at - blasts[i - 1].at).toBeCloseTo(LOOK.blasts.every, 12);
            }
        }
    });

    test('they reach from one edge of the strike\'s full effect to the other, and no further', () => {
        const blasts = blastsOf(strikeAt(300), CONFIG);
        const first = Math.hypot(blasts[0].x - 0, blasts[0].z + 300);
        const last = Math.hypot(blasts[4].x - 0, blasts[4].z + 300);
        expect(first).toBeCloseTo(AIR.full, 9);
        expect(last).toBeCloseTo(AIR.full, 9);
    });

    test('NEVER MORE THAN THREE IN ANY SECOND (PRD 16.1)', () => {
        for (const strike of MARKERS) {
            const times = blastsOf(strike, CONFIG).map((blast) => blast.at);
            for (const from of times) {
                const inWindow = times.filter((at) => at >= from && at < from + 1).length;
                expect(inWindow).toBeLessThanOrEqual(3);
            }
        }
        // By the spacing itself, with room: a third of a second or more apart.
        expect(LOOK.blasts.every).toBeGreaterThan(1 / 3);
    });

    test('EACH SWELLS IN, IT DOES NOT SWITCH ON: nothing of a blast shows on the frame it is lit', () => {
        for (const kind of ['blast', 'core']) {
            const spec = LOOK.glow[kind];
            expect([kind, burstAt(0, spec).strength]).toEqual([kind, 0]);
            // It takes several frames to come up, and is past its best well before it goes.
            const full = spec.swell * spec.life;
            expect(full).toBeGreaterThan(4 / 60);
            expect(burstAt(full / 2, spec).strength).toBeLessThan(burstAt(full, spec).strength);
            expect(burstAt(spec.life * 0.9, spec).strength).toBeLessThan(0.05);
        }
        // The dust and the smoke the same.
        for (const kind of ['smoke', 'dust']) expect(burstAt(0, LOOK.dark[kind]).strength).toBe(0);
    });

    test('THE LINE READS AS A LINE: seen from the gun its ends stand well apart, wherever the marker is', () => {
        // Flown straight down the line of sight, five blasts stand one
        // behind the other and are seen as one that goes off five times.
        for (const strike of MARKERS) {
            const blasts = blastsOf(strike, CONFIG);
            const apart = Math.abs(bearingOf(blasts[4].x, blasts[4].z) - bearingOf(blasts[0].x, blasts[0].z));
            const range = Math.hypot(strike.x, strike.z);
            // At least a blast's own width between the two ends, as an angle.
            const width = LOOK.glow.blast.size / range;
            expect(apart).toBeGreaterThan(width);
        }
    });
});

describe('what a strike lights, and when', () => {
    const strike = strikeAt(300, 20 * DEG, 30);
    const { called, lands } = timesOf(strike, CONFIG);
    const cues = cuesOf(strike, CONFIG);

    test('in the order it happens, and nothing before the call', () => {
        for (let i = 1; i < cues.length; i++) expect(cues[i].at).toBeGreaterThanOrEqual(cues[i - 1].at);
        expect(cues[0].at).toBeCloseTo(called, 12);
        expect(cues[0].kind).toBe('smoke');
    });

    test('SMOKE CLIMBS OFF THE FLARE from the call until the landing, and stops when the bombs arrive', () => {
        const smoke = cues.filter((cue) => cue.kind === 'smoke');
        expect(smoke.length).toBe(Math.ceil(AIR.delay / LOOK.smoke.every));
        for (const puff of smoke) {
            expect(puff.point).toEqual([strike.x, LOOK.flare.height, strike.z]);
            expect(puff.at).toBeLessThan(lands);
        }
        expect(smoke[1].at - smoke[0].at).toBeCloseTo(LOOK.smoke.every, 12);
        // The column is still being fed in the last moment before the landing.
        expect(lands - smoke[smoke.length - 1].at).toBeLessThanOrEqual(LOOK.smoke.every + 1e-9);
        // And it stands tall enough to be found: most of a walker's height.
        expect(LOOK.dark.smoke.rise * LOOK.dark.smoke.life).toBeGreaterThan(60);
    });

    test('each blast is its fire, its bright heart, and a little later the dust it throws up', () => {
        const blasts = blastsOf(strike, CONFIG);
        for (const kind of ['blast', 'core', 'dust']) expect(cues.filter((cue) => cue.kind === kind)).toHaveLength(blasts.length);
        blasts.forEach((blast, i) => {
            const fire = cues.filter((cue) => cue.kind === 'blast')[i];
            const dust = cues.filter((cue) => cue.kind === 'dust')[i];
            expect(fire.at).toBeCloseTo(blast.at, 12);
            expect([fire.point[0], fire.point[2]]).toEqual([blast.x, blast.z]);
            expect(dust.at).toBeCloseTo(blast.at + LOOK.blasts.dustAfter, 12);
            expect([dust.point[0], dust.point[2]]).toEqual([blast.x, blast.z]);
            // Off the plain, so a soft square is not cut in half by it.
            expect(fire.point[1]).toBeGreaterThan(0);
        });
    });

    test('BIGGER (Steve\'s QA, 2026-11-25: "a little bigger and more noticeable"): each blast burns on as a fireball that climbs, and a column of smoke stands up after it', () => {
        const blasts = blastsOf(strike, CONFIG);
        const B = LOOK.blasts;
        for (const kind of ['fire', 'column']) expect(cues.filter((cue) => cue.kind === kind)).toHaveLength(blasts.length);
        blasts.forEach((blast, i) => {
            const fire = cues.filter((cue) => cue.kind === 'fire')[i];
            const column = cues.filter((cue) => cue.kind === 'column')[i];
            expect(fire.at).toBeCloseTo(blast.at + B.fireAfter, 12);
            expect(column.at).toBeCloseTo(blast.at + B.columnAfter, 12);
            expect([fire.point[0], fire.point[2], column.point[0], column.point[2]]).toEqual([blast.x, blast.z, blast.x, blast.z]);
            // Each climbs off the blast, from above where it was lit.
            expect(fire.point[1]).toBeGreaterThan(B.height);
            expect(column.point[1]).toBeGreaterThan(fire.point[1]);
        });
        // Half as large again as the blasts were, and still never a flash:
        // what burns on swells in over a third of its life and more.
        expect(LOOK.glow.blast.size).toBeGreaterThanOrEqual(64 * 1.5);
        expect(LOOK.dark.dust.size).toBeGreaterThanOrEqual(92 * 1.5);
        expect(LOOK.glow.fire.swell).toBeGreaterThanOrEqual(0.3);
        expect(burstAt(0, LOOK.glow.fire).strength).toBe(0);
        expect(LOOK.glow.fire.rise).toBeGreaterThan(LOOK.glow.blast.rise);
        expect(LOOK.dark.column.rise * LOOK.dark.column.life).toBeGreaterThan(100);
        // What it hurts did not grow with it.
        expect(AIR).toMatchObject({ full: 70, reach: 110, damage: 1500 });
    });

    test('every kind it names is one the config draws, in the pool that draws it', () => {
        for (const cue of cues) {
            const spec = LOOK.glow[cue.kind] || LOOK.dark[cue.kind];
            expect([cue.kind, Boolean(spec && spec.size > 0 && spec.life > 0 && spec.color !== undefined)]).toEqual([cue.kind, true]);
        }
        // What glows and what darkens are never the same name.
        for (const kind of ['blast', 'core']) expect(LOOK.dark[kind]).toBeUndefined();
        for (const kind of ['smoke', 'dust']) expect(LOOK.glow[kind]).toBeUndefined();
    });

    // Every kind each pool draws.
    const KINDS = (table) => Object.keys(table).filter((key) => key !== 'pool');

    test('BOTH POOLS HOLD A WHOLE STRIKE: nothing is reused while it is still alive', () => {
        expect(KINDS(LOOK.glow).sort()).toEqual(['blast', 'core', 'fire']);
        expect(KINDS(LOOK.dark).sort()).toEqual(['column', 'dust', 'smoke']);
        for (const [table, kinds] of [[LOOK.glow, KINDS(LOOK.glow)], [LOOK.dark, KINDS(LOOK.dark)]]) {
            const mine = cues.filter((cue) => kinds.includes(cue.kind));
            let most = 0;
            for (const cue of mine) {
                const alive = mine.filter((other) => other.at <= cue.at && other.at + table[other.kind].life > cue.at).length;
                most = Math.max(most, alive);
            }
            expect(most).toBeGreaterThan(0);
            expect(most).toBeLessThanOrEqual(table.pool);
        }
    });

    test('and a second strike called the moment the first lands, whose smoke climbs through the first one\'s dust', () => {
        const second = { x: strike.x, z: strike.z, lands: strike.lands + 1 + AIR.delay * HZ };
        const both = [...cues, ...cuesOf(second, CONFIG)];
        for (const [table, kinds] of [[LOOK.glow, KINDS(LOOK.glow)], [LOOK.dark, KINDS(LOOK.dark)]]) {
            const mine = both.filter((cue) => kinds.includes(cue.kind));
            let most = 0;
            for (const cue of mine) {
                most = Math.max(most, mine.filter((other) => other.at <= cue.at && other.at + table[other.kind].life > cue.at).length);
            }
            expect(most).toBeLessThanOrEqual(table.pool);
        }
    });
});

describe('the aircraft', () => {
    const craft = LOOK.aircraft;

    test('none in the air when the strike is called, or long after it has landed', () => {
        for (const strike of MARKERS) {
            const { called, lands } = timesOf(strike, CONFIG);
            expect(aircraftAt(strike, called, CONFIG)).toEqual([]);
            expect(aircraftAt(strike, lands + 10, CONFIG)).toEqual([]);
        }
    });

    test('the leader is over the marker a moment before the strike lands, since what it dropped is still falling', () => {
        const strike = strikeAt(300, -15 * DEG);
        const { lands } = timesOf(strike, CONFIG);
        const [leader] = aircraftAt(strike, lands - craft.early, CONFIG);
        expect(leader.index).toBe(0);
        expect(leader.along).toBeCloseTo(0, 9);
        // Over it, and to one side by half the pair's spacing.
        expect(Math.hypot(leader.pos[0] - strike.x, leader.pos[2] - strike.z)).toBeCloseTo(craft.apart / 2, 9);
        expect(leader.pos[1]).toBe(craft.height);
        expect(craft.early).toBeGreaterThan(0);
    });

    test('they fly straight and level, at their speed, with their noses down the line', () => {
        const strike = strikeAt(350, 25 * DEG);
        const { lands } = timesOf(strike, CONFIG);
        const path = pathOf(strike, CONFIG);
        const a = aircraftAt(strike, lands - 1.5, CONFIG);
        const b = aircraftAt(strike, lands - 1.0, CONFIG);
        expect(a).toHaveLength(craft.count);
        a.forEach((plane, i) => {
            const moved = [b[i].pos[0] - plane.pos[0], b[i].pos[1] - plane.pos[1], b[i].pos[2] - plane.pos[2]];
            expect(Math.hypot(moved[0], moved[2])).toBeCloseTo(craft.speed * 0.5, 9);
            expect(moved[1]).toBe(0);
            expect(moved[0] / (craft.speed * 0.5)).toBeCloseTo(path.x, 9);
            expect(moved[2] / (craft.speed * 0.5)).toBeCloseTo(path.z, 9);
            // The heading turns a nose built toward +Z to that direction.
            expect(Math.sin(plane.heading)).toBeCloseTo(path.x, 9);
            expect(Math.cos(plane.heading)).toBeCloseTo(path.z, 9);
        });
    });

    test('the second is behind the first and beside it, never on top of it', () => {
        const strike = strikeAt(300);
        const { lands } = timesOf(strike, CONFIG);
        const [first, second] = aircraftAt(strike, lands - 1, CONFIG);
        const path = pathOf(strike, CONFIG);
        const gap = [second.pos[0] - first.pos[0], second.pos[2] - first.pos[2]];
        expect(gap[0] * path.x + gap[1] * path.z).toBeCloseTo(-craft.trail, 9);
        expect(Math.abs(gap[0] * -path.z + gap[1] * path.x)).toBeCloseTo(craft.apart, 9);
        expect(craft.apart).toBeGreaterThan(craft.parts.find((part) => part.name === 'wing').size[0]);
    });

    test('OVER EVERY TITAN\'S HEAD: they pass no titan through the chest', () => {
        const tallest = Math.max(...Object.values(CONFIG.titans.kinds).map((kind) => kind.height));
        expect(craft.height).toBeGreaterThan(tallest + 20);
    });

    test('THEY COME OUT OF THE FOG AND GO BACK INTO IT: neither end of the pass is where anybody can see', () => {
        for (const strike of MARKERS) {
            const { lands } = timesOf(strike, CONFIG);
            const start = lands - craft.early - craft.span / craft.speed;
            const end = lands - craft.early + (craft.span + (craft.count - 1) * craft.trail) / craft.speed;
            // In the air for the whole pass, and for nothing either side of it.
            expect(aircraftAt(strike, start - 0.05, CONFIG)).toEqual([]);
            expect(aircraftAt(strike, end + 0.05, CONFIG)).toEqual([]);
            for (const [time, index] of [[start + 0.01, 0], [end - 0.01, craft.count - 1]]) {
                const plane = aircraftAt(strike, time, CONFIG).find((one) => one.index === index);
                expect(plane).toBeDefined();
                const far = Math.hypot(plane.pos[0], plane.pos[1] - EYE.y, plane.pos[2]);
                expect(visibility(far, CONFIG.fog)).toBe(0);
            }
        }
    });

    test('a visitor firing at a titan\'s chest has them in the frame as they cross the marker, on a wide screen and a tall one', () => {
        const strike = strikeAt(300);
        const { lands } = timesOf(strike, CONFIG);
        for (const aspect of [16 / 9, 9 / 19.5]) {
            // The gun on a walker's chest, sixty meters up, at the marker.
            const view = { eye: [0, EYE.y, 0], yaw: 0, pitch: Math.atan2(60 - EYE.y, 300), fov: fovFor(aspect, CONFIG.lens), aspect };
            const [leader] = aircraftAt(strike, lands - craft.early, CONFIG);
            const at = projectToFrame(leader.pos, view);
            expect(at.ahead).toBe(true);
            expect(Math.abs(at.x)).toBeLessThan(1);
            expect(at.y).toBeGreaterThan(0);
            expect(at.y).toBeLessThan(1);
        }
    });
});

describe('the flare', () => {
    test('a light is seen through dust that hides a wall: it never dims below its floor', () => {
        expect(flareVisibility(50, CONFIG)).toBe(1);
        expect(flareVisibility(300, CONFIG)).toBeCloseTo(visibility(300, CONFIG.fog), 12);
        // Deep in the fog, where the fog's own curve has nothing left.
        expect(visibility(AIR.farthest, CONFIG.fog)).toBe(0);
        expect(flareVisibility(AIR.farthest, CONFIG)).toBe(LOOK.flare.floor);
        expect(LOOK.flare.floor).toBeGreaterThan(0.25);
        for (let d = 0; d <= 700; d += 25) expect(flareVisibility(d, CONFIG)).toBeGreaterThanOrEqual(flareVisibility(d + 25, CONFIG));
    });

    test('its own size up close, and a floor of angle far away, so it is a mark at the farthest it can be put', () => {
        expect(flareSize(100, LOOK.flare)).toBe(LOOK.flare.size);
        expect(flareSize(AIR.farthest, LOOK.flare)).toBeCloseTo(LOOK.flare.minAngle * AIR.farthest, 9);
        // The floor is a rule that binds: at the farthest a marker can be
        // put, the flare is drawn larger than it is.
        expect(flareSize(AIR.farthest, LOOK.flare)).toBeGreaterThan(LOOK.flare.size);
        // Never smaller on the screen than that angle: about sixteen pixels
        // of a phone held upright.
        for (const d of [120, 300, 650]) expect(flareSize(d, LOOK.flare) / d).toBeGreaterThanOrEqual(LOOK.flare.minAngle - 1e-12);
    });
});

describe('the view, on real three', () => {
    let THREE;
    let scene;
    let view;
    const strike = strikeAt(300, 10 * DEG, 30);
    const { called, lands } = timesOf(strike, CONFIG);

    beforeAll(async () => { THREE = await loadRealThree(); });
    beforeEach(() => {
        globalThis.THREE = THREE;
        scene = new THREE.Scene();
        view = createStrikeView(scene, CONFIG);
    });
    afterEach(() => { delete globalThis.THREE; });

    /** Play the clock from `from` to `to` a frame at a time, as the page does. */
    function play(from, to, held = strike) {
        for (let time = from; time <= to + 1e-9; time += 1 / 60) {
            view.sync(typeof held === 'function' ? held(time) : held, time, EYE);
            view.update(1 / 60, EYE);
        }
    }

    test('nothing shows, and nothing is going on, until there is a strike', () => {
        view.sync(null, 5, EYE);
        expect(view.ring.visible).toBe(false);
        expect(view.flare.visible).toBe(false);
        expect(view.aircraft.map((plane) => plane.visible)).toEqual([false, false]);
        expect(view.state()).toEqual({ marked: false, aircraft: 0, runs: 0, cues: 0, bursts: 0 });
    });

    test('THE MARKER: a ring on the plain as wide as the strike\'s full effect, where it was marked', () => {
        view.sync(strike, called, EYE);
        expect(view.ring.visible).toBe(true);
        expect(view.ring.position.x).toBeCloseTo(strike.x, 9);
        expect(view.ring.position.z).toBeCloseTo(strike.z, 9);
        // Lying on the plain, just clear of it.
        expect(view.ring.position.y).toBeGreaterThan(0);
        expect(view.ring.position.y).toBeLessThan(1);
        expect(view.ring.rotation.x).toBeCloseTo(-Math.PI / 2, 12);
        expect(view.ring.geometry.parameters.outerRadius).toBe(AIR.full);
        expect(view.ring.material.fog).toBe(true);
        expect(view.state().marked).toBe(true);
    });

    test('THE FLARE stands over the marker, faces the eye, and is dimmed by its own curve and not the fog\'s', () => {
        view.sync(strike, called, EYE);
        expect(view.flare.visible).toBe(true);
        const m = view.flare.matrix.elements;
        expect([m[12], m[13], m[14]]).toEqual([strike.x, LOOK.flare.height, strike.z]);
        const far = Math.hypot(strike.x, LOOK.flare.height - EYE.y, strike.z);
        expect(Math.hypot(m[0], m[1], m[2])).toBeCloseTo(flareSize(far, LOOK.flare), 9);
        // Its face is toward the eye.
        const toEye = [EYE.x - m[12], EYE.y - m[13], EYE.z - m[14]];
        const cos = (m[8] * toEye[0] + m[9] * toEye[1] + m[10] * toEye[2]) / Math.hypot(...toEye);
        expect(cos).toBeCloseTo(1, 9);
        // Additive, with its own fog.
        expect(view.flare.material.blending).toBe(THREE.AdditiveBlending);
        expect(view.flare.material.fog).toBe(false);
        expect(view.flare.material.userData.selfFog).toBe(true);
        expect(view.flare.material.depthWrite).toBe(false);
        const full = new THREE.Color(LOOK.flare.color);
        expect(view.flare.material.color.r / full.r).toBeCloseTo(flareVisibility(far, CONFIG), 9);

        // A marker deep in the fog is still lit.
        const deep = strikeAt(AIR.farthest, 0, 60);
        const other = createStrikeView(new THREE.Scene(), CONFIG);
        other.sync(deep, timesOf(deep, CONFIG).called, EYE);
        expect(other.flare.material.color.r / full.r).toBeCloseTo(LOOK.flare.floor, 9);
        // And drawn larger than it is, so it is still a mark out there.
        const e = other.flare.matrix.elements;
        const deepFar = Math.hypot(deep.x, LOOK.flare.height - EYE.y, deep.z);
        expect(Math.hypot(e[0], e[1], e[2])).toBeCloseTo(flareSize(deepFar, LOOK.flare), 9);
        expect(Math.hypot(e[0], e[1], e[2])).toBeGreaterThan(LOOK.flare.size * 1.1);
    });

    test('smoke is lit as the clock runs, and A CLOCK THAT STANDS STILL LIGHTS NOTHING: that is a pause', () => {
        play(called, called + 2);
        const lit = view.state().bursts;
        expect(lit).toBeGreaterThanOrEqual(6);
        const left = view.state().cues;
        // The same moment, sixty times over, with nothing updated.
        for (let i = 0; i < 60; i++) view.sync(strike, called + 2, EYE);
        expect(view.state().cues).toBe(left);
        expect(view.state().bursts).toBe(lit);
    });

    test('A STRIKE IS NOTICED ONCE, however many frames it is on its way', () => {
        play(called, called + 1);
        expect(view.state().runs).toBe(1);
        const all = cuesOf(strike, CONFIG).length;
        const due = cuesOf(strike, CONFIG).filter((cue) => cue.at <= called + 1 + 1e-9).length;
        expect(view.state().cues).toBe(all - due);
    });

    test('the aircraft are where the sequence says, the right way up, with their noses down the line', () => {
        const time = lands - 1.2;
        play(called, time);
        const expected = aircraftAt(strike, time - ((time - called) % (1 / 60)), CONFIG);
        expect(view.state().aircraft).toBe(2);
        const path = pathOf(strike, CONFIG);
        view.group.updateMatrixWorld(true);
        view.aircraft.forEach((plane, i) => {
            expect(plane.visible).toBe(true);
            expect(plane.position.y).toBe(LOOK.aircraft.height);
            expect(Math.hypot(plane.position.x - expected[i].pos[0], plane.position.z - expected[i].pos[2])).toBeLessThan(LOOK.aircraft.speed / 60 + 1e-6);
            const nose = new THREE.Vector3(0, 0, 1).applyQuaternion(plane.quaternion);
            expect(nose.x).toBeCloseTo(path.x, 9);
            expect(nose.y).toBeCloseTo(0, 9);
            expect(nose.z).toBeCloseTo(path.z, 9);
            const up = new THREE.Vector3(0, 1, 0).applyQuaternion(plane.quaternion);
            expect(up.y).toBeCloseTo(1, 9);
        });
    });

    test('an aircraft is a few boxes of the size the config says, dark, and it takes the fog like a titan', () => {
        const plane = view.aircraft[0];
        expect(plane.children.map((part) => part.name)).toEqual(LOOK.aircraft.parts.map((part) => part.name));
        plane.children.forEach((part, i) => {
            expect(part.scale.toArray()).toEqual(LOOK.aircraft.parts[i].size);
            expect(part.material.fog).toBe(true);
            expect(part.material.userData.selfFog).toBeUndefined();
            // One cube and one material between every part of both.
            expect(part.geometry).toBe(view.aircraft[1].children[0].geometry);
            expect(part.material).toBe(view.aircraft[1].children[0].material);
        });
        // Longer than it is wide in the body, and wider across the wing than it is long there.
        const box = new THREE.Box3().setFromObject(plane);
        const size = box.getSize(new THREE.Vector3());
        expect(size.z).toBeCloseTo(22, 6);
        expect(size.x).toBeCloseTo(19, 6);
        // Big enough to be a shape and not a speck over a marker 400 meters out.
        expect(size.z / 400).toBeGreaterThan(0.04);
    });

    test('THE MARKER BURNS UNTIL THE STRIKE LANDS ON IT, and then it is gone', () => {
        play(called, lands - 0.05);
        expect(view.ring.visible).toBe(true);
        expect(view.flare.visible).toBe(true);
        play(lands - 0.03, lands + 0.05, null);
        expect(view.ring.visible).toBe(false);
        expect(view.flare.visible).toBe(false);
        expect(view.state().marked).toBe(false);
    });

    test('IT PLAYS TO ITS END AFTER THE RULES HAVE FORGOTTEN IT: the last blasts, the dust, the aircraft leaving', () => {
        const blasts = cuesOf(strike, CONFIG).filter((cue) => cue.kind === 'blast');
        // The rules hold the strike until it lands, and not a step longer.
        const held = (time) => (time < lands ? strike : null);
        play(called, lands, held);
        const before = view.state();
        expect(before.cues).toBeGreaterThan(0);
        expect(before.runs).toBe(1);
        const B = LOOK.blasts;
        play(lands + 1 / 60, blasts[4].at + Math.max(B.dustAfter, B.fireAfter, B.columnAfter) + 0.05, held);
        expect(view.state().cues).toBe(0);
        // Still a run: the aircraft are on their way out.
        expect(view.state().aircraft).toBeGreaterThan(0);
        expect(view.state().runs).toBe(1);
        play(blasts[4].at + 0.4, lands + 12, held);
        expect(view.state()).toEqual({ marked: false, aircraft: 0, runs: 0, cues: 0, bursts: 0 });
        expect(view.aircraft.map((plane) => plane.visible)).toEqual([false, false]);
    });

    test('THE PAGE IS TOLD AS EACH BLAST GOES OFF, once a blast, where it is, on the clock it is given: a pause tells nothing', () => {
        const told = [];
        const own = createStrikeView(new THREE.Scene(), CONFIG, { onBlast: (point) => told.push({ point, at: clock }) });
        let clock = called;
        const blasts = cuesOf(strike, CONFIG).filter((cue) => cue.kind === 'blast');
        for (; clock <= blasts[1].at + 1 / 120; clock += 1 / 60) own.sync(clock < lands ? strike : null, clock, EYE);
        expect(told).toHaveLength(2);
        // A clock that stands still, sixty frames over: nothing more.
        for (let i = 0; i < 60; i++) own.sync(strike, clock, EYE);
        expect(told).toHaveLength(2);
        for (; clock <= lands + 3; clock += 1 / 60) own.sync(clock < lands ? strike : null, clock, EYE);
        expect(told.map((one) => one.point)).toEqual(blasts.map((cue) => cue.point));
        told.forEach((one, i) => {
            expect(one.at).toBeGreaterThanOrEqual(blasts[i].at - 1e-9);
            expect(one.at).toBeLessThan(blasts[i].at + 1 / 60);
        });
        // And a view nobody asked to be told tells nobody.
        expect(() => createStrikeView(new THREE.Scene(), CONFIG).sync(strike, lands, EYE)).not.toThrow();
    });

    test('aircraft that are gone early do not take the last blasts with them', () => {
        // With these numbers the aircraft outlast everything else. With a
        // short pass they do not, and the run must still play to its end.
        const short = { ...CONFIG, airstrike: { ...LOOK, aircraft: { ...LOOK.aircraft, span: 40 } } };
        const own = createStrikeView(new THREE.Scene(), short);
        const held = (time) => (time < lands ? strike : null);
        for (let time = called; time <= lands + 0.1; time += 1 / 60) {
            own.sync(held(time), time, EYE);
            own.update(1 / 60, EYE);
        }
        // Landed, nothing in the air, and two blasts still to come.
        expect(own.state().aircraft).toBe(0);
        expect(own.state().cues).toBeGreaterThan(0);
        expect(own.state().runs).toBe(1);
        const last = cuesOf(strike, CONFIG).pop().at;
        for (let time = lands + 0.1; time <= last + 0.1; time += 1 / 60) {
            own.sync(null, time, EYE);
            own.update(1 / 60, EYE);
        }
        expect(own.state().cues).toBe(0);
        expect(own.state().runs).toBe(0);
        expect(own.glow.active()).toBeGreaterThan(0);
    });

    test('a second strike, called the moment the first has landed, is its own sequence', () => {
        const held = (time) => (time < lands ? strike : null);
        play(called, lands, held);
        const second = strikeAt(250, -20 * DEG, 30 + 1 / 60 + AIR.delay);
        play(lands + 1 / 60, lands + 0.5, second);
        expect(view.state().runs).toBe(2);
        expect(view.state().marked).toBe(true);
        expect(view.ring.position.x).toBeCloseTo(second.x, 9);
    });

    test('a new run puts everything away, and the frame the shaders are compiled on shows everything', () => {
        play(called, lands - 1);
        expect(view.state().bursts).toBeGreaterThan(0);
        view.clear();
        expect(view.state()).toEqual({ marked: false, aircraft: 0, runs: 0, cues: 0, bursts: 0 });
        expect([view.ring.visible, view.flare.visible, ...view.aircraft.map((plane) => plane.visible)]).toEqual([false, false, false, false]);
        view.warm(true);
        expect([view.ring.visible, view.flare.visible, ...view.aircraft.map((plane) => plane.visible)]).toEqual([true, true, true, true]);
        view.warm(false);
        expect([view.ring.visible, view.flare.visible, ...view.aircraft.map((plane) => plane.visible)]).toEqual([false, false, false, false]);
    });

    test('TWO POOLS: what glows is added to the frame, and smoke and dust are taken away from it', () => {
        expect(view.glow.mesh.name).toBe('strike-glow');
        expect(view.dark.mesh.name).toBe('strike-smoke');
        expect(view.glow.size).toBe(LOOK.glow.pool);
        expect(view.dark.size).toBe(LOOK.dark.pool);
        expect(view.glow.material.blending).toBe(THREE.AdditiveBlending);
        expect(view.dark.material.blending).toBe(THREE.SubtractiveBlending);
        // This release of three draws a subtractive material only when it
        // is told its colors are premultiplied. Without it: nothing, and an
        // error in the console.
        expect(view.dark.material.premultipliedAlpha).toBe(true);
        for (const pool of [view.glow, view.dark]) {
            expect(pool.material.fog).toBe(false);
            expect(pool.material.userData.selfFog).toBe(true);
            expect(pool.material.depthWrite).toBe(false);
        }
        // Smoke first, and fire over it.
        expect(view.dark.mesh.renderOrder).toBeLessThan(view.glow.mesh.renderOrder);
    });

    test('each thing goes to the pool that draws it: smoke to the dark one, the blasts to the bright one', () => {
        play(called, called + 1);
        expect(view.dark.active()).toBeGreaterThan(0);
        expect(view.glow.active()).toBe(0);
        play(called + 1 + 1 / 60, lands);
        expect(view.glow.active()).toBeGreaterThan(0);
    });
});

describe('the config\'s promises about the look', () => {
    test('the smoke leaves signal red: it takes most of the green and blue from what is behind it, and little of the red', () => {
        const c = LOOK.dark.smoke.color;
        const [r, g, b] = [(c >> 16) & 255, (c >> 8) & 255, c & 255];
        expect(r).toBeLessThan(80);
        expect(g).toBeGreaterThan(140);
        expect(b).toBeGreaterThan(160);
    });

    test('the dust darkens without blacking out: under half of any color goes, even at its thickest', () => {
        const c = LOOK.dark.dust.color;
        for (const shift of [16, 8, 0]) {
            expect((c >> shift) & 255).toBeGreaterThan(40);
            expect((c >> shift) & 255).toBeLessThan(128);
        }
    });
});

describe('AS IT SHIPS, WITH THE FOG OFF', () => {
    test('the flare is seen whole at any distance, and the aircraft are in plain view for the whole of their pass', () => {
        expect(SHIPPED.fog.on).toBe(false);
        for (const distance of [120, 300, 650]) expect(flareVisibility(distance, SHIPPED)).toBe(1);
        expect(visibility(900, SHIPPED.fog)).toBe(1);
    });
});
