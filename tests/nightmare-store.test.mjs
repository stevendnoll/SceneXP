// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What the night keeps between visits (www/nightmare/js/store.js, PRD 12):
 * the longest night on each difficulty, the difficulty chosen last, and the
 * settings. All of it in this browser and nowhere else.
 *
 * What is held here: that A LONGER NIGHT IS NEVER OVERWRITTEN BY A SHORTER
 * ONE, that whatever is found in storage is cleaned before it is believed
 * (a visitor can type anything into it), and that a browser with no
 * storage, or one that throws, costs the visitor nothing but the memory.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const S = await import('../www/nightmare/js/store.js');

const KEYS = C.storage;
const CLOCK = C.arc.clock;
const B = C.night.brightness;
const LIMITS = { speed: C.settings.speed, brightness: { min: B.least, max: B.most, step: B.step, start: B.start }, volume: C.settings.volume };

/** A storage that is a plain object, and counts what is written. */
function fakeStorage(start = {}) {
    const data = { ...start };
    const writes = [];
    return {
        data,
        writes,
        getItem: (key) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null),
        setItem: (key, value) => { writes.push(key); data[key] = String(value); },
        removeItem: (key) => { writes.push(`-${key}`); delete data[key]; }
    };
}
const store = (storage) => S.createStore(KEYS, LIMITS, CLOCK, storage);
const hour = (h, m = 0) => (h < 12 ? h + 24 : h) * 60 + m;

describe('where it is kept', () => {
    test('three keys, each the scene\'s own, and none for how a visitor listens', () => {
        expect(KEYS).toEqual({
            best: 'scenexp.nightmare.best', difficulty: 'scenexp.nightmare.difficulty', settings: 'scenexp.nightmare.settings'
        });
        // The choice of headphones or speakers is asked for every time: it
        // depends on the room, not on the visitor.
        // What is kept besides the settings a visitor sets: that the lesson
        // has been had, and which kinds have been met and so explained.
        expect(Object.keys(S.defaultSettings(LIMITS)).sort())
            .toEqual([
                'brightness', 'cues', 'invert',
                // (And, 2026-12-20, the fright's five: each is told of once.)
                'metBlackout', 'metFalter', 'metFar', 'metFight', 'metFlare', 'metGiant', 'metKnock', 'metRun', 'metSmall',
                // (And, 2026-12-23, whether the score is played.)
                'score', 'speed', 'taught', 'volume'
            ]);
    });

    test('nothing is written until there is something to keep', () => {
        const storage = fakeStorage();
        const kept = store(storage);
        kept.level();
        kept.settings();
        kept.bests();
        expect(storage.writes).toEqual([]);
    });
});

describe('the difficulty chosen last', () => {
    test('one of three, or none', () => {
        expect(S.LEVELS).toEqual(['easy', 'medium', 'hard']);
        expect(Object.keys(C.levels)).toEqual(S.LEVELS);
        for (const level of S.LEVELS) expect(S.cleanLevel(level)).toBe(level);
        for (const bad of ['', 'Easy', 'nightmare', 'constructor', null, undefined, 2, {}, ['easy']]) expect(S.cleanLevel(bad)).toBe(null);
    });

    test('it is kept as its name, and anything else found there is no choice', () => {
        const storage = fakeStorage();
        const kept = store(storage);
        expect(kept.level()).toBe(null);
        expect(kept.setLevel('hard')).toBe(true);
        expect(storage.data[KEYS.difficulty]).toBe('hard');
        expect(store(storage).level()).toBe('hard');
        expect(kept.setLevel('impossible')).toBe(false);
        expect(storage.data[KEYS.difficulty]).toBe('hard');
        expect(store(fakeStorage({ [KEYS.difficulty]: '<b>hard</b>' })).level()).toBe(null);
    });
});

describe('the settings', () => {
    test('a visitor with nothing kept gets the page as it is made', () => {
        expect(store(fakeStorage()).settings()).toEqual({
            speed: C.settings.speed.start, invert: false, cues: true, brightness: B.start, volume: 1, taught: false,
            // The score is played unless a visitor says not (2026-12-23).
            score: true,
            metSmall: false, metGiant: false, metKnock: false, metFlare: false,
            metFalter: false, metRun: false, metBlackout: false, metFight: false, metFar: false
        });
        expect(C.settings.speed).toEqual({ min: 0.5, max: 2, step: 0.1, start: 1 });
        expect(C.settings.volume).toEqual({ min: 0, max: 1, step: 0.05, start: 1 });
    });

    test('they come back as they were kept', () => {
        const storage = fakeStorage();
        const wanted = {
            speed: 1.4, invert: true, cues: false, score: false, brightness: 1.35, volume: 0.45, taught: true, metSmall: true, metGiant: true, metKnock: false, metFlare: true,
            metFalter: true, metRun: false, metBlackout: true, metFight: false, metFar: true
        };
        expect(store(storage).setSettings(wanted)).toBe(true);
        expect(store(storage).settings()).toEqual(wanted);
        expect(storage.writes).toEqual([KEYS.settings]);
    });

    test('WHAT IS FOUND IS CLEANED BEFORE IT IS BELIEVED: held to its range, on its step, and of its kind', () => {
        const clean = (raw) => S.cleanSettings(raw, LIMITS);
        const made = S.defaultSettings(LIMITS);
        expect(clean({ speed: 99, brightness: -4 })).toMatchObject({ speed: C.settings.speed.max, brightness: B.least });
        expect(clean({ speed: 1.234, brightness: 1.3333 })).toMatchObject({ speed: 1.2, brightness: 1.35 });
        expect(clean({ speed: '1.5' }).speed).toBe(1.5);
        // Silence is a volume like any other, and is kept as one.
        expect(clean({ volume: 0 }).volume).toBe(0);
        expect(clean({ volume: 7 }).volume).toBe(1);
        expect(clean({ volume: -1 }).volume).toBe(0);
        expect(clean({ volume: 'loud' }).volume).toBe(1);
        // Not a number at all: the page's own.
        for (const bad of ['fast', null, NaN, Infinity, true, '', ' ', {}, [], [1.5]]) {
            expect(`${JSON.stringify(bad)}: ${clean({ speed: bad }).speed}`).toBe(`${JSON.stringify(bad)}: ${made.speed}`);
        }
        // A switch is on or off, and a word is neither.
        expect(clean({ invert: 'yes', cues: 0, taught: 'true' })).toEqual(made);
        expect(clean({ invert: true, cues: false, taught: true })).toMatchObject({ invert: true, cues: false, taught: true });
        // THE SCORE IS ONE OF THEM (2026-12-23): off only for a visitor who
        // turned it off, so one who kept their settings before there was a
        // score has it, and a word in its place is not a no.
        expect(clean({ score: false }).score).toBe(false);
        expect(clean({ speed: 1.4, cues: false }).score).toBe(true);
        for (const odd of ['off', 0, null, 'false', {}]) expect(clean({ score: odd }).score).toBe(true);
        // The kinds that have been met are switches like any other.
        expect(clean({ metSmall: 1, metGiant: 1, metKnock: 'yes', metFlare: 'true' })).toEqual(made);
        expect(clean({ metSmall: true, metKnock: true, metFlare: true })).toMatchObject({ metSmall: true, metGiant: false, metKnock: true, metFlare: true });
        // The tallest one's is kept like the others, and by itself.
        expect(clean({ metGiant: true })).toMatchObject({ metSmall: false, metGiant: true, metKnock: false, metFlare: false });
        // Settings kept before there were kinds are read as nobody met.
        expect(clean({ speed: 1.5, invert: true, cues: true, brightness: 1, taught: true }))
            .toMatchObject({ taught: true, metSmall: false, metKnock: false, volume: 1 });
        // One told what a knock did before it drew the fire down is told
        // again: that was another thing to know.
        expect(clean({ taught: true, metCaller: true })).toEqual({ ...made, taught: true });
        // Nothing rides along that is not a setting.
        expect(Object.keys(clean({ speed: 1, onload: 'alert(1)', __proto__: { admin: true } })).sort()).toEqual(Object.keys(made).sort());
        for (const junk of [null, undefined, 'settings', 7, [], [1, 2]]) expect(clean(junk)).toEqual(made);
    });

    test('and what is kept is cleaned on its way in as well', () => {
        const storage = fakeStorage();
        store(storage).setSettings({ speed: 50, extra: 'x', invert: 'no' });
        expect(JSON.parse(storage.data[KEYS.settings])).toEqual({ ...S.defaultSettings(LIMITS), speed: C.settings.speed.max });
    });

    test('storage that holds something that is not JSON is storage that holds nothing', () => {
        const kept = store(fakeStorage({ [KEYS.settings]: '{speed:', [KEYS.best]: 'undefined' }));
        expect(kept.settings()).toEqual(S.defaultSettings(LIMITS));
        expect(kept.bests()).toEqual({ easy: null, medium: null, hard: null });
    });
});

describe('the longest night', () => {
    test('a night is an hour on the clock, in whole minutes, between ten and six', () => {
        expect(S.cleanBest(hour(3, 12), CLOCK)).toBe(hour(3, 12));
        expect(S.cleanBest(hour(3, 12) + 0.9, CLOCK)).toBe(hour(3, 12));
        expect(S.cleanBest(CLOCK.from, CLOCK)).toBe(CLOCK.from);
        expect(S.cleanBest(CLOCK.to, CLOCK)).toBe(CLOCK.to);
        expect(S.cleanBest(String(hour(1)), CLOCK)).toBe(hour(1));
        for (const bad of [CLOCK.from - 1, CLOCK.to + 1, 0, -5, 1e9, NaN, Infinity, null, '', ' ', true, false, 'late', {}, [], [hour(2)]]) {
            expect(`${JSON.stringify(bad)}: ${S.cleanBest(bad, CLOCK)}`).toBe(`${JSON.stringify(bad)}: null`);
        }
    });

    test('the first night on a difficulty is the longest so far', () => {
        const storage = fakeStorage();
        const kept = store(storage);
        expect(kept.bests()).toEqual({ easy: null, medium: null, hard: null });
        expect(kept.recordNight('easy', hour(23, 40))).toEqual({ best: hour(23, 40), previous: null, isNew: true });
        expect(store(storage).bests()).toEqual({ easy: hour(23, 40), medium: null, hard: null });
    });

    test('A LONGER NIGHT IS NEVER OVERWRITTEN BY A SHORTER ONE, nor by one just as long', () => {
        const storage = fakeStorage();
        const kept = store(storage);
        kept.recordNight('medium', hour(2, 10));
        const written = storage.writes.length;
        // Shorter: nothing is written at all.
        expect(kept.recordNight('medium', hour(23, 5))).toEqual({ best: hour(2, 10), previous: hour(2, 10), isNew: false });
        expect(kept.recordNight('medium', hour(2, 10))).toEqual({ best: hour(2, 10), previous: hour(2, 10), isNew: false });
        expect(storage.writes.length).toBe(written);
        expect(store(storage).bests().medium).toBe(hour(2, 10));
        // Longer: it is.
        expect(kept.recordNight('medium', hour(2, 11))).toEqual({ best: hour(2, 11), previous: hour(2, 10), isNew: true });
        expect(store(storage).bests().medium).toBe(hour(2, 11));
        // And the morning is the longest there is.
        expect(kept.recordNight('medium', CLOCK.to)).toEqual({ best: CLOCK.to, previous: hour(2, 11), isNew: true });
        expect(kept.recordNight('medium', hour(5, 59))).toMatchObject({ best: CLOCK.to, isNew: false });
        expect(kept.recordNight('medium', CLOCK.to)).toMatchObject({ best: CLOCK.to, isNew: false });
    });

    test('each difficulty has its own, and a night on one does not touch another', () => {
        const storage = fakeStorage();
        const kept = store(storage);
        kept.recordNight('easy', hour(4));
        kept.recordNight('hard', hour(23, 30));
        expect(kept.recordNight('medium', hour(1))).toMatchObject({ previous: null, isNew: true });
        expect(kept.bests()).toEqual({ easy: hour(4), medium: hour(1), hard: hour(23, 30) });
    });

    test('a night that is no night is not kept, and costs what was kept nothing', () => {
        const storage = fakeStorage();
        const kept = store(storage);
        kept.recordNight('easy', hour(1));
        const before = storage.data[KEYS.best];
        expect(kept.recordNight('easy', 99999)).toEqual({ best: hour(1), previous: hour(1), isNew: false });
        expect(kept.recordNight('easy', NaN)).toMatchObject({ isNew: false });
        expect(kept.recordNight('nightmare', hour(3))).toEqual({ best: null, previous: null, isNew: false });
        expect(storage.data[KEYS.best]).toBe(before);
    });

    test('what is found there is cleaned: a night typed in by hand is believed only if it could have happened', () => {
        const typed = JSON.stringify({ easy: 99999, medium: '<img>', hard: hour(2), extra: hour(3) });
        const kept = store(fakeStorage({ [KEYS.best]: typed }));
        expect(kept.bests()).toEqual({ easy: null, medium: null, hard: hour(2) });
        // And the next night recorded writes back only what is clean.
        const storage = fakeStorage({ [KEYS.best]: typed });
        store(storage).recordNight('easy', hour(23, 15));
        expect(JSON.parse(storage.data[KEYS.best])).toEqual({ easy: hour(23, 15), medium: null, hard: hour(2) });
        for (const junk of ['[1,2,3]', '"easy"', '7', 'null']) {
            expect(store(fakeStorage({ [KEYS.best]: junk })).bests()).toEqual({ easy: null, medium: null, hard: null });
        }
    });

    test('FORGETTING them forgets them, and leaves the settings and the difficulty alone', () => {
        const storage = fakeStorage();
        const kept = store(storage);
        kept.recordNight('easy', hour(4));
        kept.setLevel('medium');
        kept.setSettings({ speed: 1.5 });
        expect(kept.forgetBests()).toBe(true);
        expect(kept.bests()).toEqual({ easy: null, medium: null, hard: null });
        expect(Object.keys(storage.data).sort()).toEqual([KEYS.difficulty, KEYS.settings].sort());
        expect(kept.level()).toBe('medium');
        expect(kept.settings().speed).toBe(1.5);
        // The next night is a first night again.
        expect(kept.recordNight('easy', hour(23))).toMatchObject({ previous: null, isNew: true });
    });
});

describe('a browser that will not keep anything', () => {
    const refuses = {
        getItem: () => { throw new Error('denied'); },
        setItem: () => { throw new Error('denied'); },
        removeItem: () => { throw new Error('denied'); }
    };

    test('storage that throws costs the visitor the memory and nothing else', () => {
        const kept = store(refuses);
        expect(kept.level()).toBe(null);
        expect(kept.settings()).toEqual(S.defaultSettings(LIMITS));
        expect(kept.bests()).toEqual({ easy: null, medium: null, hard: null });
        expect(kept.setLevel('easy')).toBe(false);
        expect(kept.setSettings({ speed: 2 })).toBe(false);
        expect(kept.forgetBests()).toBe(false);
        // The night is still told it was a first night, so the card reads right.
        expect(kept.recordNight('easy', hour(1))).toEqual({ best: hour(1), previous: null, isNew: true });
    });

    test('and so does no storage at all', () => {
        const kept = store(null);
        expect(kept.level()).toBe(null);
        expect(kept.setLevel('easy')).toBe(false);
        expect(kept.settings()).toEqual(S.defaultSettings(LIMITS));
        expect(kept.recordNight('hard', hour(2))).toEqual({ best: hour(2), previous: null, isNew: true });
        expect(kept.forgetBests()).toBe(false);
    });

    test('a storage that is full keeps what it had', () => {
        const storage = fakeStorage();
        store(storage).recordNight('easy', hour(2));
        const full = { ...storage, setItem: () => { throw new Error('quota'); } };
        expect(store(full).recordNight('easy', hour(4))).toMatchObject({ best: hour(4), isNew: true });
        expect(store(storage).bests().easy).toBe(hour(2));
    });
});
