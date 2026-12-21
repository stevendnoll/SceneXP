// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * WHAT A KNOCK DOES (TASKS N7, config `watch.caller.draw`): it draws the
 * fire down for a moment, and each of them the flashlight is not on takes one
 * step in the dark it makes.
 *
 * Why there is such a thing is the last pair of tests here. Nothing a fed
 * fire holds ever gets in, so a visitor who only fed it, and never once
 * looked round, won. Now THE NIGHT IS WON BY LISTENING: one who goes by the
 * sounds alone can win it, and one who does not hear them cannot.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const N = await import('../www/nightmare/js/night.js');
const F = await import('../www/nightmare/js/fire.js');
const W = await import('../www/nightmare/js/watchers.js');
const Q = await import('../www/nightmare/js/cues.js');
const { buildWoods, seeded } = await import('../www/nightmare/js/woods.js');

const D = C.watch.caller.draw;
const WHOLE = D.fall + D.hold + D.rise;
const DEG = Math.PI / 180;
const woods = buildWoods(C.woods, C.camp);
const up = { yaw: 0, pitch: 1.2, act: false, nightfall: true };
// (And without the fright, which has its own tests: a flashlight that
// fails, one that runs, and the night's set pieces.)
const still = { ...C, play: { ...C.play, storm: false, alarms: false, heart: false, falter: false, rush: false, pieces: false } };
const off = { ...still, play: { ...still.play, calls: false } };

describe('the fire, drawn down', () => {
    test('down quickly, held, and back, with no jump in it anywhere', () => {
        expect(F.drawnAt(-1, D)).toBe(0);
        expect(F.drawnAt(0, D)).toBe(0);
        expect(F.drawnAt(D.fall, D)).toBe(D.most);
        expect(F.drawnAt(D.fall + D.hold * 0.5, D)).toBe(D.most);
        expect(F.drawnAt(WHOLE, D)).toBeCloseTo(0, 12);
        expect(F.drawnAt(60, D)).toBe(0);
        expect(F.drawnAt(NaN, D)).toBe(0);
        let last = 0;
        for (let t = 0; t <= WHOLE + 0.1; t += 1 / 60) {
            const now = F.drawnAt(t, D);
            expect(Math.abs(now - last)).toBeLessThan(0.12);
            last = now;
        }
        // It is a dimming and not a blink: well under the three a second
        // that would be a flicker.
        expect(WHOLE).toBeGreaterThan(1);
    });
});

/** A dark night with one of them at each [range, degrees], on open ground,
 *  and nobody else to come. */
function withFigures(places, config = still) {
    const night = N.createNight(config, 'easy', { seed: 5, lesson: false });
    let guard = 0;
    while (night.phase !== 'dark') {
        N.stepNight(night, up, config, woods);
        if (guard++ > 6000) throw new Error('it never got dark');
    }
    night.figures.length = 0;
    night.knocks.length = 0;
    places.forEach(([range, degrees, extra = {}], i) => {
        const figure = W.createWatcher(i, 0, 900 + i * 37, extra.kind);
        night.figures.push(Object.assign(figure, {
            state: 'coming', x: Math.sin(degrees * DEG) * range, z: -Math.cos(degrees * DEG) * range, timer: 99
        }, extra));
    });
    return night;
}

/** Let an act's knock go now. */
const knock = (night) => night.knocks.push({ at: night.darkTime, bearing: 1.2, range: 30 });

function run(night, seconds, input = up, config = still) {
    const log = [];
    for (let i = 0; i < Math.round(seconds * 60); i++) {
        night.fire.fuel = 1;
        for (const event of N.stepNight(night, input, config, woods)) log.push({ time: night.time, event });
    }
    return log;
}

describe('IN THE NIGHT', () => {
    test('EVERY KNOCK DRAWS IT, it takes no wood, and what the stage draws is what the rule has', () => {
        const night = withFigures([]);
        knock(night);
        const seen = [];
        for (let i = 0; i < 60 * (WHOLE + 0.3); i++) {
            night.fire.fuel = 1;
            N.stepNight(night, up, still, woods);
            seen.push(night.drawn);
            expect(N.lightState(night, up, still).dip).toBeCloseTo(1 - (1 - night.dip) * (1 - night.drawn), 12);
        }
        expect(Math.max(...seen)).toBe(D.most);
        expect(seen[seen.length - 1]).toBe(0);
        expect(night.fire.logs).toBe(C.levels.easy.logs);
        // Nor does it with the thing turned off.
        const without = withFigures([], off);
        knock(without);
        run(without, 0.5, up, off);
        expect(without.drawn).toBe(0);
    });

    test('ONE KNOCK, ONE STEP: each the fire was holding takes one, even a quick one, and is then held again', () => {
        const night = withFigures([[4.6, 95], [4.4, 160], [4.2, -120, { kind: 'small' }]]);
        // (Standing there a moment first: one the light has only just landed
        // on has its nerve to get back.)
        run(night, 0.5);
        expect(night.figures.every((figure) => figure.held)).toBe(true);
        const from = night.figures.map((figure) => W.rangeOf(figure));
        knock(night);
        const log = run(night, WHOLE + 0.2);
        const steps = log.filter((one) => one.event.type === 'step');
        expect(steps.map((one) => one.event.id).sort()).toEqual([0, 1, 2]);
        night.figures.forEach((figure, i) => {
            expect(W.rangeOf(figure)).toBeLessThan(from[i] - 0.1);
            expect(W.rangeOf(figure)).toBeGreaterThan(from[i] - C.watch.step * 1.5);
        });
        // And there they stay.
        const stood = night.figures.map((figure) => W.rangeOf(figure));
        run(night, 2);
        expect(night.figures.map((figure) => W.rangeOf(figure))).toEqual(stood);
    });

    test('ONE THE FLASHLIGHT IS ON DOES NOT MOVE, fire or no fire', () => {
        const night = withFigures([[4.6, 95], [7, 0]]);
        const at = { ...night.figures[1] };
        const aim = { yaw: 0, pitch: 0.02, act: false, nightfall: true };
        run(night, 0.5, aim);
        knock(night);
        const log = run(night, WHOLE + 0.2, aim);
        expect(log.filter((one) => one.event.type === 'step').map((one) => one.event.id)).toEqual([0]);
        expect([night.figures[1].x, night.figures[1].z]).toEqual([at.x, at.z]);
    });

    test('and it keeps its nerve: looked away from, it is no readier than it was', () => {
        const held = { state: 'coming', kind: 'tall', held: true, stared: true, nerve: 1.1, timer: 2 };
        const byFireOnly = { state: 'coming', kind: 'tall', held: true, stared: false, nerve: 1.1, timer: 2 };
        W.stir([held, byFireOnly], null, true, () => 0.5, C.watch.caller);
        expect(held).toMatchObject({ nerve: 1.1, timer: 2 });
        expect(byFireOnly.nerve).toBe(0);
        expect(byFireOnly.timer).toBeLessThan(D.fall + D.hold);
        // In a night where a knock leaves the fire alone, one the fire
        // holds is held, and stays so.
        const standing = { ...byFireOnly, nerve: 1.1, timer: 2 };
        W.stir([standing], null, false, () => 0.5, C.watch.caller);
        expect(standing).toMatchObject({ nerve: 1.1, timer: 2 });
    });

    test('two at once are no deeper than one, and it is counted among the things that change the whole picture', () => {
        const night = withFigures([]);
        knock(night);
        run(night, 0.1);
        knock(night);
        let most = 0;
        for (let i = 0; i < 90; i++) {
            run(night, 1 / 60);
            most = Math.max(most, night.drawn);
        }
        expect(most).toBe(D.most);
        expect(night.governor.flashes.length).toBe(2);
    });
});

describe('THE ONE THAT KNOCKS', () => {
    test('CAN ALWAYS BE FOUND: nothing stands between it and the seat', () => {
        // Where each kind is put, over a good many arrivals in the dark. (One
        // that walks in may start behind a trunk, and is the better for it.)
        const rng = seeded(11);
        const hiddenOf = (kind) => {
            let hidden = 0;
            let put = 0;
            for (let i = 0; i < 150; i++) {
                const figure = W.createWatcher(1, 0, 900 + i, kind);
                const spot = W.arrivalFor(figure, [], C, woods, rng, () => 0, () => true);
                if (!spot) continue;
                put += 1;
                if (!W.inSight({ ...spot, size: figure.size }, C, woods)) hidden += 1;
            }
            expect(put).toBeGreaterThan(100);
            return hidden;
        };
        expect(hiddenOf('caller')).toBe(0);
        // (More than ten of them, when they began twenty meters out. They
        // begin just outside what the flashlight can burn now, where the
        // trunks are fewer: 2026-12-20's evening.)
        expect(hiddenOf('tall')).toBeGreaterThan(0);
    });
});

// ---- The pair the milestone is for ----------------------------------------------

const SIDE = { ahead: 0, right: Math.PI / 2, behind: Math.PI, left: -Math.PI / 2 };
const SPREAD = { ahead: 30 * DEG, right: 62 * DEG, behind: 34 * DEG, left: 62 * DEG };

/**
 * THE SIDE A CAPTION NAMES, as a visitor reads it. (This visitor used to ask
 * the glints, which are at the left and the right edge and nowhere else: the
 * answer was never anything but "ahead", and so it went by its own turning
 * and nothing it was told. Found 2026-12-20, when the fire's circle came in
 * and one of them stood breathing two meters behind it for half a minute.)
 */
const sideIn = (caption) => (/behind/.test(caption) ? 'behind' : /left/.test(caption) ? 'left' : /(on|to) your right/.test(caption) ? 'right' : 'ahead');

/** The view, turned toward a target no faster than a hand turns. */
function toward(view, target) {
    const turn = Math.atan2(Math.sin(target.yaw - view.yaw), Math.cos(target.yaw - view.yaw));
    view.yaw += Math.max(-0.06, Math.min(0.06, turn));
    view.pitch += Math.max(-0.04, Math.min(0.04, target.pitch - view.pitch));
}

/**
 * A visitor who knows only what the page says: the caption, the glint at the
 * edge, the ring on one in the light, and how the fire looks. It is never
 * told where any of them is.
 *
 * AND IT DOES WHAT THE RING SAYS (2026-12-20, evening): "Hold to burn", so
 * with a ring on one it holds the action, and with one of them on it, it
 * presses five times a second, as the words over that say to.
 */
function byCues() {
    const view = { yaw: 0, pitch: -0.1 };
    const cues = Q.createCues();
    let hunt = null;
    let tick = 0;
    return {
        hear(events) {
            Q.stepCues(cues, events, { x: 0, z: 0, yaw: view.yaw }, N.STEP, C.cues, C.words.cues);
            if (cues.captionFor < C.cues.caption - 1e-9 || !cues.caption) return;
            // The heart is in the visitor, and has no side to turn to.
            if (/heart/.test(cues.caption)) return;
            const side = sideIn(cues.caption);
            const isKnock = /knock/.test(cues.caption);
            const rank = /close|Breathing/.test(cues.caption) ? 3 : isKnock ? 2 : 1;
            if (!hunt || rank >= hunt.rank) hunt = { rank, middle: view.yaw + SIDE[side], wide: SPREAD[side], t: 0, left: isKnock ? 7 : 4 };
        },
        act(night) {
            const fire = night.fire;
            tick += 1;
            if (night.grab) return { ...view, act: tick % 12 < 6, flash: 0 };
            // (The ring stays on one through the moment's dark of its
            // fighting the light. When it went out with the light, this
            // visitor let go, looked for it, and was reached five times.)
            const on = N.ringed(night);
            const ring = on ? on.figure : null;
            let target = { yaw: view.yaw + 0.02, pitch: 0.01 };
            let act = false;
            if (ring) {
                target = { yaw: Math.atan2(ring.x, -ring.z), pitch: 0 };
                act = true;
            } else if ((fire.logs > 0 && fire.fuel + fire.owed < (hunt ? 0.35 : 0.62) && !fire.spent) || fire.feed > 0) {
                target = F.fireAim(C);
                act = F.onFire(view, C);
            } else if (hunt) {
                // Sweep the side it came from.
                hunt.t += N.STEP;
                hunt.left -= N.STEP;
                target = { yaw: hunt.middle + hunt.wide * Math.sin(hunt.t * 1.5), pitch: 0.01 };
                if (hunt.left <= 0) hunt = null;
            }
            toward(view, target);
            return { ...view, act, flash: 0 };
        }
    };
}

/** A visitor who keeps the fire fed, and never looks round at anything. */
function byFire() {
    const view = { ...F.fireAim(C) };
    return {
        hear() {},
        act(night) {
            const fire = night.fire;
            return { ...view, act: (fire.logs > 0 && fire.fuel + fire.owed < 0.62 && !fire.spent) || fire.feed > 0, flash: 0, nightfall: true };
        }
    };
}

function play(visitor, config) {
    const night = N.createNight(config, 'easy', { seed: 3, lesson: false });
    let knocks = 0;
    let guard = 0;
    while (night.phase !== 'won' && night.phase !== 'lost') {
        const events = N.stepNight(night, visitor.act(night), config, woods);
        visitor.hear(events);
        knocks += events.filter((event) => event.type === 'call').length;
        if (guard++ > 60 * 700) throw new Error('the night never ended');
    }
    return { night, knocks };
}

describe('THE NIGHT IS WON BY LISTENING', () => {
    // (Slow ones: a whole night each, and the only whole nights here.)
    test('a visitor who goes by the sounds alone can win it', () => {
        const { night, knocks } = play(byCues(), C);
        expect(night.phase).toBe('won');
        expect(knocks).toBeGreaterThan(0);
    }, 120000);

    test('ONE WHO ONLY FEEDS THE FIRE CANNOT, with wood to spare, and not at the first knock either', () => {
        const { night, knocks } = play(byFire(), C);
        expect(night.phase).toBe('lost');
        expect(night.fire.logs).toBeGreaterThan(0);
        expect(knocks).toBeGreaterThanOrEqual(3);
        // (Half of it, until an hour could lay the fire down to its embers
        // and one of them at the seat had to be shaken off.)
        expect(night.darkTime).toBeGreaterThan(C.levels.easy.dark / 3);
    }, 120000);
});
