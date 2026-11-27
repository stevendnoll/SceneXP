// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The storm as it is seen (www/titan/js/stormview.js): the rain round the
 * eye, and the lightning, on real three.js with the shared lightning part
 * (www/shared/js/lightning-1.0.0.js) under it.
 *
 * THE PART OWNS THE FLASH'S SHAPE, AND THE GAME OWNS WHEN. So what is held
 * here is the join: the part's own schedule never fires, every stroke is one
 * the game asked for and the governor allowed, a stroke is ONE swell and
 * never a flicker, and a flash can be held still for a capture.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG, TITAN_LIGHTNING } = await import('../www/titan/js/config.js');
const { createStormView } = await import('../www/titan/js/stormview.js');
const { weatherAt, rainStreaks } = await import('../www/titan/js/weather.js');
const { flashesPerSecondCeiling, strikeRateAt } = await import('../www/shared/js/lightning-1.0.0.js');
const { buildScene } = await import('../www/titan/js/stage.js');

const W = CONFIG.weather;
const HZ = 60;
const STORM = weatherAt(1, W);
const DRY = weatherAt(0, W);

let THREE;
beforeAll(async () => {
    THREE = await loadRealThree();
    globalThis.THREE = THREE;
});
afterAll(() => { delete globalThis.THREE; });

/** A storm in a scene of its own. */
function make(options = {}) {
    const built = buildScene(CONFIG, { aspect: 16 / 9 });
    const view = createStormView(built.scene, built.camera, CONFIG, TITAN_LIGHTNING, options);
    return { built, view };
}

/** Run a storm for `seconds`, and hand back the flash's level every frame. */
function play(view, seconds, at = () => ({ weather: STORM, released: 0 }), from = 0) {
    const levels = [];
    for (let step = 0; step <= seconds * HZ; step++) {
        const time = from + step / HZ;
        levels.push(view.sync({ time, ...at(time) }));
    }
    return levels;
}

/** How many separate swells a list of levels holds. */
function swells(levels) {
    let count = 0;
    for (let i = 1; i < levels.length; i++) if (levels[i] > 0 && levels[i - 1] === 0) count += 1;
    return count;
}

describe('the lightning\'s settings, as the shared part reads them', () => {
    test('THE PART\'S OWN SCHEDULE NEVER FIRES: its rate is nothing at every moment of any run', () => {
        for (const seconds of [0, 1, 60, 600, 3600]) expect(strikeRateAt(seconds, TITAN_LIGHTNING)).toBe(0);
        expect(TITAN_LIGHTNING.storm.lightning).toBe(CONFIG.lightning);
        expect(TITAN_LIGHTNING.camera.fov).toBe(CONFIG.lens.wideFov);
    });

    test('A STROKE IS ONE SWELL, NEVER TWO, and the part\'s own floor is under three flashes a second', () => {
        expect(CONFIG.lightning.strokeChance).toBe(0);
        expect(CONFIG.lightning.reduced.strokeChance).toBe(0);
        expect(flashesPerSecondCeiling(TITAN_LIGHTNING)).toBeLessThanOrEqual(CONFIG.comfort.most - CONFIG.comfort.keep.storm);
        // And the storm's own strokes are much further apart than that.
        expect(W.strokes.every[0]).toBeGreaterThan(3);
        expect(W.strokes.after).toBeGreaterThan(1);
    });

    test('calmer effects make a stroke a slow swell at a fraction of the brightness', () => {
        const R = CONFIG.lightning.reduced;
        expect(R.gain).toBeLessThan(0.4);
        expect(R.attackSeconds).toBeGreaterThanOrEqual(CONFIG.lightning.attackSeconds * 3);
        expect(R.decaySeconds).toBeGreaterThan(CONFIG.lightning.decaySeconds);
    });

    test('it strikes over the city, always behind the fog', () => {
        expect(CONFIG.lightning.nearMetres).toBeGreaterThan(CONFIG.world.spit.shore);
        expect(CONFIG.lightning.farMetres).toBeGreaterThan(CONFIG.lightning.nearMetres);
        expect(CONFIG.lightning.farMetres).toBeLessThan(CONFIG.lens.far);
    });
});

describe('in the dry', () => {
    test('no rain is drawn and no stroke falls, however long it goes on and however many titans set out', () => {
        const { view } = make();
        const levels = play(view, 90, (time) => ({ weather: DRY, released: Math.floor(time / 15) }));
        expect(Math.max(...levels)).toBe(0);
        expect(view.rain.visible).toBe(false);
        expect(view.state()).toMatchObject({ asked: 0, refused: 0, struck: 0, raining: false, falling: 0, level: 0 });
        expect(view.bolt.visible).toBe(false);
    });
});

describe('in the storm', () => {
    test('a stroke behind a release, and its flash rises fast, falls away, and is gone inside half a second', () => {
        const { view } = make();
        const levels = play(view, 6, (time) => ({ weather: STORM, released: time >= 1 ? 1 : 0 }));
        const first = levels.findIndex((v) => v > 0);
        // Asked for `after` seconds behind the release, and seen the frame
        // after it is asked for.
        expect(first / HZ).toBeGreaterThanOrEqual(1 + W.strokes.after - 1e-9);
        expect(first / HZ).toBeLessThan(1 + W.strokes.after + 0.1);
        const last = levels.length - 1 - [...levels].reverse().findIndex((v) => v > 0);
        expect((last - first) / HZ).toBeLessThan(0.5);
        expect((last - first) / HZ).toBeGreaterThan(0.2);
        const peak = Math.max(...levels);
        expect(peak).toBeGreaterThan(0.3);
        expect(peak).toBeLessThanOrEqual(1);
        // The peak comes early, and it falls all the way to nothing.
        expect(levels.indexOf(peak) - first).toBeLessThan(8);
        expect(levels[levels.length - 1]).toBe(0);
    });

    test('NO FLICKER: every stroke is one swell, up once and down once', () => {
        const { view } = make();
        const levels = play(view, 120, (time) => ({ weather: STORM, released: Math.floor(time / 20) }));
        expect(swells(levels)).toBe(view.state().struck);
        expect(view.state().struck).toBeGreaterThan(8);
        // Inside a swell the level never turns back up once it has begun to
        // fall: one rise and one fall.
        let turns = 0;
        let falling = false;
        for (let i = 1; i < levels.length; i++) {
            if (levels[i] === 0) { falling = false; continue; }
            if (levels[i] < levels[i - 1]) falling = true;
            else if (falling && levels[i] > levels[i - 1] + 1e-9) turns += 1;
        }
        expect(turns).toBe(0);
    });

    test('NEVER MORE THAN THREE FLASHES IN ANY SECOND, and in this storm never more than two', () => {
        const { view } = make();
        // Titans set out far faster than any run sends them, so strokes
        // behind releases land on top of the ones between.
        const levels = play(view, 180, (time) => ({ weather: STORM, released: Math.floor(time / 6) }));
        const starts = [];
        for (let i = 1; i < levels.length; i++) if (levels[i] > 0 && levels[i - 1] === 0) starts.push(i / HZ);
        expect(starts.length).toBeGreaterThan(20);
        for (let i = 2; i < starts.length; i++) expect(starts[i] - starts[i - 2]).toBeGreaterThan(1);
        // And never nearer together than the part's own floor.
        for (let i = 1; i < starts.length; i++) {
            expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(CONFIG.lightning.minGapSeconds - 1.5 / HZ);
        }
    });

    test('the same run has the same storm, flash for flash', () => {
        const at = (time) => ({ weather: STORM, released: Math.floor(time / 17) });
        const a = play(make().view, 90, at);
        const b = play(make().view, 90, at);
        expect(b).toEqual(a);
        expect(swells(a)).toBeGreaterThan(5);
    });

    test('a stroke the governor refuses is dropped, and is never shown late', () => {
        // A governor with no room for the storm at all.
        const strict = { ...CONFIG, comfort: { ...CONFIG.comfort, keep: { ...CONFIG.comfort.keep, storm: CONFIG.comfort.most } } };
        const built = buildScene(CONFIG, { aspect: 16 / 9 });
        const view = createStormView(built.scene, built.camera, strict, TITAN_LIGHTNING);
        const levels = play(view, 60, (time) => ({ weather: STORM, released: Math.floor(time / 10) }));
        expect(Math.max(...levels)).toBe(0);
        const state = view.state();
        expect(state.asked).toBeGreaterThan(4);
        expect(state.refused).toBe(state.asked);
    });

    test('NONE ROUND AN AIR STRIKE\'S LANDING', () => {
        const { view } = make();
        const landing = 1 + W.strokes.after;
        const levels = play(view, 8, (time) => ({ weather: STORM, released: time >= 1 ? 1 : 0, strikeAt: landing }));
        for (let i = 0; i < levels.length; i++) {
            if (Math.abs(i / HZ - landing) < W.strokes.clear) expect(levels[i]).toBe(0);
        }
    });

    test('a new run starts the storm again: the same strokes at the same moments', () => {
        const { view } = make();
        const at = (time) => ({ weather: STORM, released: Math.floor(time / 17) });
        const first = play(view, 60, at);
        view.reset();
        expect(view.state()).toMatchObject({ asked: 0, refused: 0, struck: 0, level: 0 });
        const second = play(view, 60, at);
        const starts = (levels) => levels.map((v, i) => (i && v > 0 && levels[i - 1] === 0 ? i : -1)).filter((i) => i >= 0);
        expect(starts(second)).toEqual(starts(first));
        expect(starts(first).length).toBeGreaterThan(3);
    });
});

describe('with calmer effects', () => {
    test('A STROKE IS A SLOW SWELL AT A FRACTION OF THE BRIGHTNESS, and still only one', () => {
        const at = (time) => ({ weather: STORM, released: time >= 1 ? 1 : 0 });
        const plain = play(make().view, 6, at);
        const calm = play(make({ calm: true }).view, 6, at);
        const R = CONFIG.lightning.reduced;
        expect(Math.max(...calm)).toBeLessThanOrEqual(R.gain + 1e-9);
        expect(Math.max(...calm)).toBeLessThan(Math.max(...plain) * 0.5);
        expect(Math.max(...calm)).toBeGreaterThan(0);
        // It takes longer to reach its peak, and longer to go.
        const rise = (levels) => levels.indexOf(Math.max(...levels)) - levels.findIndex((v) => v > 0);
        const length = (levels) => levels.filter((v) => v > 0).length;
        expect(rise(calm)).toBeGreaterThan(rise(plain) * 2);
        expect(length(calm)).toBeGreaterThan(length(plain));
        expect(swells(calm)).toBe(1);
    });
});

describe('a flash held for a capture', () => {
    test('held that many seconds into a stroke, the same every frame, with the storm not asked for anything', () => {
        const { view } = make();
        view.hold(CONFIG.qa.flash);
        const levels = play(view, 3, () => ({ weather: STORM, released: 3 }));
        expect(new Set(levels).size).toBe(1);
        expect(levels[0]).toBeGreaterThan(0.3);
        expect(view.state()).toMatchObject({ held: CONFIG.qa.flash, asked: 0, struck: 0 });
        // A reset for a new run leaves the held flash where it is.
        view.reset();
        expect(view.sync({ time: 0, weather: STORM })).toBe(levels[0]);
    });

    test('the config\'s own moment is the flash at its brightest, and later in a stroke it is dimmer', () => {
        const at = (seconds) => { const { view } = make(); view.hold(seconds); return view.sync({ time: 0, weather: STORM }); };
        const peak = at(CONFIG.qa.flash);
        expect(peak).toBeGreaterThan(at(0.01));
        expect(peak).toBeGreaterThan(at(0.2));
        expect(at(0.2)).toBeGreaterThan(0);
        expect(at(0.9)).toBe(0);
        expect(CONFIG.qa.flash).toBeGreaterThanOrEqual(CONFIG.lightning.attackSeconds);
    });
});

describe('the rain', () => {
    test('one draw of thin lines, as many as the weather has, and fewer on a phone', () => {
        const desk = make().view;
        const phone = make({ mobile: true }).view;
        expect(desk.rain.isLineSegments).toBe(true);
        expect(desk.rain.geometry.getAttribute('position').count).toBe(W.rainfall.count * 2);
        expect(phone.rain.geometry.getAttribute('position').count).toBe(W.rainfall.mobile * 2);
        expect(desk.rain.name).toBe('rain');
    });

    test('IT TAKES THE FOG LIKE EVERYTHING ELSE, writes no depth, and is as faint as the rain is light', () => {
        const { view } = make();
        expect(view.rain.material.fog).toBe(true);
        expect(view.rain.material.depthWrite).toBe(false);
        expect(view.rain.material.transparent).toBe(true);
        view.sync({ time: 3, weather: STORM });
        expect(view.rain.visible).toBe(true);
        expect(view.rain.material.opacity).toBeCloseTo(W.rainfall.opacity, 12);
        const light = weatherAt((W.rain[0] + W.rain[1]) / 2, W);
        expect(view.state().falling).toBe(STORM.rain);
        view.sync({ time: 3.1, weather: light });
        expect(view.rain.material.opacity).toBeCloseTo(W.rainfall.opacity * light.rain, 12);
        // And the state says how much of it is drawn: a trace too faint to
        // draw is not drawn, and is not said to be.
        expect(view.state().falling).toBe(light.rain);
        view.sync({ time: 3.15, weather: { ...light, rain: 0.005 } });
        expect(view.rain.visible).toBe(false);
        expect(view.state()).toMatchObject({ raining: false, falling: 0 });
        expect(light.rain).toBeGreaterThan(0.2);
        expect(light.rain).toBeLessThan(0.8);
        // Never a veil: at its heaviest it is still mostly seen through.
        expect(W.rainfall.opacity).toBeLessThan(0.5);
        view.sync({ time: 3.2, weather: DRY });
        expect(view.rain.visible).toBe(false);
        expect(view.state()).toMatchObject({ raining: false, falling: 0 });
    });

    test('its streaks are where the arithmetic puts them, round the eye, and they fall', () => {
        const { view } = make();
        view.sync({ time: 5, weather: STORM });
        const position = view.rain.geometry.getAttribute('position');
        const streaks = rainStreaks(W.rainfall);
        let low = Infinity;
        let high = -Infinity;
        for (let i = 0; i < position.count; i++) { low = Math.min(low, position.getY(i)); high = Math.max(high, position.getY(i)); }
        expect(high).toBeLessThanOrEqual(W.rainfall.box.y[1] + CONFIG.seat.eyeHeight + 1e-3);
        expect(low).toBeGreaterThan(W.rainfall.box.y[0] + CONFIG.seat.eyeHeight - W.rainfall.length - 1e-3);
        expect(position.getX(0)).toBeCloseTo(streaks[0][0], 4);
        expect(position.getZ(0)).toBeCloseTo(streaks[0][2], 4);
        const before = position.getY(0);
        const version = position.version;
        view.sync({ time: 5.05, weather: STORM });
        expect(position.version).toBeGreaterThan(version);
        expect(position.getY(0)).not.toBe(before);
    });

    test('ROUND THE CAMERA WHERE A LOST RUN PUTS IT DOWN (TASKS T9c): the box goes with the eye, its long side the way it looks, and back to the seat after', () => {
        const { view } = make();
        // Every streak's top, in the world, as drawn.
        const tops = () => {
            view.rain.updateMatrixWorld(true);
            const position = view.rain.geometry.getAttribute('position');
            const out = [];
            for (let i = 0; i < position.count; i += 2) {
                out.push(new THREE.Vector3(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(view.rain.matrixWorld));
            }
            return out;
        };
        const B = W.rainfall.box;
        // Down on the plain, looking back up the runway and off to the left.
        const eye = [40, 0.45, -80];
        const yaw = -0.6;
        const ahead = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
        view.sync({ time: 5, weather: STORM, around: { eye, yaw } });
        expect(view.state().around).toEqual(eye);
        let reach = 0;
        let behind = 0;
        for (const top of tops()) {
            const d = top.clone().sub(new THREE.Vector3(...eye));
            expect(d.y).toBeGreaterThanOrEqual(B.y[0] - 1e-3);
            expect(d.y).toBeLessThanOrEqual(B.y[1] + 1e-3);
            const along = d.x * ahead.x + d.z * ahead.z;
            reach = Math.max(reach, along);
            behind = Math.max(behind, -along);
        }
        // As far ahead of it as the box reaches ahead of the seat, and as little behind.
        expect(reach).toBeGreaterThan(-B.z[0] * 0.95);
        expect(behind).toBeLessThan(B.z[1] + 1e-3);
        view.sync({ time: 5.1, weather: STORM });
        expect(view.state().around).toBe(null);
        for (const top of tops().slice(0, 50)) expect(top.y).toBeGreaterThanOrEqual(B.y[0] + CONFIG.seat.eyeHeight - 1e-3);
    });
});

describe('what it puts in the scene', () => {
    test('the rain, the bolt and the flash\'s own light, and the bolt says it looks after its own fading', () => {
        const { built, view } = make();
        expect(built.scene.getObjectByName('rain')).toBe(view.rain);
        expect(built.scene.getObjectByName('lightning')).toBe(view.bolt);
        expect(view.bolt.material.fog).toBe(false);
        expect(view.bolt.material.userData.selfFog).toBe(true);
        const light = built.scene.getObjectByName('lightningFlash');
        expect(light.isDirectionalLight).toBe(true);
        // There from the start at nothing, since adding a light later would
        // recompile every material on the frame of the first flash.
        expect(light.intensity).toBe(0);
        play(view, 5, (time) => ({ weather: STORM, released: time >= 0.5 ? 1 : 0 }));
        expect(light.intensity).toBe(0);
    });
});

describe('THE THUNDER IS TOLD OF EVERY STROKE DRAWN, ONCE (T8 round 2)', () => {
    test('each stroke the governor let through is reported once, and taking the reports empties them', () => {
        const { view } = make();
        play(view, 90, (time) => ({ weather: STORM, released: Math.floor(time / 17) }));
        const { asked, refused } = view.state();
        const heard = view.takeHeard();
        expect(asked - refused).toBeGreaterThan(3);
        expect(heard).toHaveLength(asked - refused);
        for (const one of heard) expect(one).toEqual({ kind: 'stroke' });
        expect(view.takeHeard()).toEqual([]);
    });

    test('a stroke the governor refuses is not drawn, and so is not heard; a new run forgets what was not taken', () => {
        const strict = { ...CONFIG, comfort: { ...CONFIG.comfort, keep: { ...CONFIG.comfort.keep, storm: CONFIG.comfort.most } } };
        const built = buildScene(CONFIG, { aspect: 16 / 9 });
        const view = createStormView(built.scene, built.camera, strict, TITAN_LIGHTNING);
        play(view, 60, (time) => ({ weather: STORM, released: Math.floor(time / 10) }));
        expect(view.state().asked).toBeGreaterThan(4);
        expect(view.takeHeard()).toEqual([]);
        const open = make().view;
        play(open, 90, (time) => ({ weather: STORM, released: Math.floor(time / 17) }));
        open.reset();
        expect(open.takeHeard()).toEqual([]);
    });
});
