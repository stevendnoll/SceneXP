// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The false alarms (www/nightmare/js/alarms.js, PRD 8.3): an owl, a branch, a
 * small animal.
 *
 * What is held here is that they are FAIR. One is never made over a sound of
 * theirs, nor just before one, and it never comes from where one of them is.
 * A visitor who is fooled was fooled by an owl.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const A = await import('../www/nightmare/js/alarms.js');
const N = await import('../www/nightmare/js/night.js');
const { buildWoods } = await import('../www/nightmare/js/woods.js');

const K = C.alarms;
const EASY = C.levels.easy;
const woods = buildWoods(C.woods, C.camp);
const DEG = Math.PI / 180;
const DT = 0.1;

/** Every alarm of `seconds` in an act, with the woods as quiet as `quiet`
 *  says they are at each moment. */
function listen(seed, { seconds = 600, act = 1, quiet = () => 60, figures = [] } = {}) {
    const alarms = A.createAlarms(seed, K);
    const out = [];
    for (let time = 0; time < seconds; time += DT) {
        const one = A.stepAlarms(alarms, { time, act, quiet: quiet(time), figures }, K);
        if (one) out.push({ time, ...one });
    }
    return out;
}

describe('when', () => {
    test('the first once the dark has settled, and then one every so often', () => {
        for (const seed of [1, 2, 3, 47]) {
            const all = listen(seed);
            expect(all[0].time).toBeGreaterThanOrEqual(K.first[0]);
            expect(all[0].time).toBeLessThanOrEqual(K.first[1] + DT * 2);
            for (let i = 1; i < all.length; i++) {
                const gap = all[i].time - all[i - 1].time;
                expect(gap).toBeGreaterThanOrEqual(K.every[0] - DT);
                expect(gap).toBeLessThanOrEqual(K.every[1] + DT * 2);
            }
        }
        // The same night is the same night, and another is another.
        expect(listen(3)).toEqual(listen(3));
        expect(listen(3)).not.toEqual(listen(4));
    });

    test('NEVER WITHIN A SECOND OF ANYTHING THEY DO, and it waits for the quiet', () => {
        // One of them makes a sound every four seconds.
        const all = listen(5, { quiet: (time) => time % 4 });
        expect(all.length).toBeGreaterThan(8);
        for (const one of all) expect(one.time % 4).toBeGreaterThanOrEqual(K.clear - 1e-6);
    });

    test('WITH NO QUIET TO BE HAD it is let go, and the next one is not early for it', () => {
        expect(listen(5, { quiet: () => K.clear * 0.5 })).toEqual([]);
        // Busy for the first minute and a half, and then not.
        const all = listen(5, { quiet: (time) => (time < 90 ? 0 : 60), seconds: 240 });
        expect(all[0].time).toBeGreaterThan(90);
        expect(all[1].time - all[0].time).toBeGreaterThanOrEqual(K.every[0] - DT);
    });
});

describe('what, and where', () => {
    test('each act has its own: no owl in the rain, and no branch in still air', () => {
        expect(A.ALARMS).toEqual(Object.keys(K.kinds));
        expect(K.acts).toHaveLength(C.arc.acts.length + 1);
        K.acts.forEach((kinds, act) => {
            const heard = new Set([1, 2, 3].flatMap((seed) => listen(seed, { act }).map((one) => one.kind)));
            expect([...heard].sort()).toEqual([...kinds].sort());
        });
        expect(K.acts[0]).not.toContain('branch');
        expect(K.acts[2]).toEqual(['branch']);
    });

    test('not the same thing twice running, where there is another', () => {
        for (const act of [0, 1]) {
            const all = listen(9, { act });
            for (let i = 1; i < all.length; i++) expect(all[i].kind).not.toBe(all[i - 1].kind);
        }
    });

    test('at its own height, as far off as it is ever heard from', () => {
        for (const one of listen(7, { seconds: 1200 })) {
            const spec = K.kinds[one.kind];
            const range = Math.hypot(one.at[0], one.at[2]);
            expect(range).toBeGreaterThanOrEqual(spec.range[0] - 1e-9);
            expect(range).toBeLessThanOrEqual(spec.range[1] + 1e-9);
            expect(one.at[1]).toBe(spec.height);
        }
    });

    test('NEVER FROM WHERE ONE OF THEM IS: it comes from the side with the most room', () => {
        // Four of them, all in front and to the right.
        const figures = [-20, 25, 70, 110].map((degrees) => ({ x: Math.sin(degrees * DEG) * 9, z: -Math.cos(degrees * DEG) * 9 }));
        for (const seed of [1, 2, 3]) {
            for (const one of listen(seed, { figures })) {
                const bearing = Math.atan2(one.at[0], -one.at[2]);
                for (const figure of figures) {
                    const off = Math.abs(Math.atan2(Math.sin(bearing - Math.atan2(figure.x, -figure.z)), Math.cos(bearing - Math.atan2(figure.x, -figure.z))));
                    expect(off).toBeGreaterThan(45 * DEG);
                }
            }
        }
    });
});

describe('IN A NIGHT', () => {
    // The fire kept full by hand and nobody's knock drawing it down, so they
    // walk up and stand, and the night goes on being one. (And none of an
    // hour's own pieces, 2026-12-20's evening: the wind takes a full fire
    // down to its embers now, and a visitor looking at the sky is reached.)
    const calm = { ...C, play: { ...C.play, calls: false, pieces: false } };
    const sky = { yaw: 0, pitch: 1.2, act: false, nightfall: true };
    const THEIRS = ['step', 'knock', 'call', 'turned', 'breath'];
    function night(config, seconds) {
        const one = N.createNight(config, 'easy', { seed: 5, lesson: false });
        const log = [];
        for (let i = 0; i < 60 * (C.arc.dusk + seconds) && one.phase !== 'lost'; i++) {
            one.fire.fuel = 1;
            for (const event of N.stepNight(one, sky, config, woods)) log.push({ time: one.time, event });
        }
        return log;
    }
    const log = night(calm, 130);

    test('THEY KEEP STILL FOR A SECOND EITHER SIDE OF IT, so none is ever made over one of their steps', () => {
        const alarms = log.filter((one) => one.event.type === 'alarm');
        const theirs = log.filter((one) => THEIRS.includes(one.event.type));
        expect(alarms.length).toBeGreaterThanOrEqual(3);
        expect(theirs.length).toBeGreaterThan(20);
        for (const alarm of alarms) {
            const nearest = Math.min(...theirs.map((one) => Math.abs(one.time - alarm.time)));
            expect(nearest).toBeGreaterThanOrEqual(K.clear - N.STEP * 2);
        }
    });

    test('and an address can have a night without them', () => {
        const without = night({ ...calm, play: { ...calm.play, alarms: false } }, 60);
        expect(without.some((one) => one.event.type === 'alarm')).toBe(false);
        expect(EASY.dark).toBeGreaterThan(130);
    });
});
