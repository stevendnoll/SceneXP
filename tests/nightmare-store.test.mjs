// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What the walk keeps between visits (www/nightmare/js/store.js): the
 * settings, in this browser and nowhere else.
 *
 * What is held here: that whatever is found in storage is cleaned before it
 * is believed (a visitor can type anything into it), and that a browser with
 * no storage, or one that throws, costs the visitor nothing but the memory.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const S = await import('../www/nightmare/js/store.js');

const KEYS = C.storage;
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
const store = (storage) => S.createStore(KEYS, LIMITS, storage);

describe('where it is kept', () => {
    test('one key, the scene\'s own, and nothing about how a visitor listens', () => {
        expect(KEYS).toEqual({ settings: 'scenexp.nightmare.settings' });
        // The choice of headphones or speakers is asked for every time: it
        // depends on the room, not on the visitor.
        expect(Object.keys(S.defaultSettings(LIMITS)).sort()).toEqual(['brightness', 'cues', 'invert', 'score', 'speed', 'volume']);
    });

    test('nothing is written until there is something to keep', () => {
        const storage = fakeStorage();
        const kept = store(storage);
        kept.settings();
        expect(storage.writes).toEqual([]);
    });
});

describe('the settings', () => {
    test('a visitor with nothing kept gets the page as it is made', () => {
        expect(store(fakeStorage()).settings()).toEqual({
            speed: C.settings.speed.start, invert: false, cues: true, brightness: B.start, volume: 1,
            // The score is played unless a visitor says not (2026-12-23).
            score: true
        });
        expect(C.settings.speed).toEqual({ min: 0.5, max: 2, step: 0.1, start: 1 });
        expect(C.settings.volume).toEqual({ min: 0, max: 1, step: 0.05, start: 1 });
    });

    test('they come back as they were kept', () => {
        const storage = fakeStorage();
        const wanted = { speed: 1.4, invert: true, cues: false, score: false, brightness: 1.35, volume: 0.45 };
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
        expect(clean({ invert: 'yes', cues: 0 })).toEqual(made);
        expect(clean({ invert: true, cues: false })).toMatchObject({ invert: true, cues: false });
        // THE SCORE IS ONE OF THEM (2026-12-23): off only for a visitor who
        // turned it off, so one who kept their settings before there was a
        // score has it, and a word in its place is not a no.
        expect(clean({ score: false }).score).toBe(false);
        expect(clean({ speed: 1.4, cues: false }).score).toBe(true);
        for (const odd of ['off', 0, null, 'false', {}]) expect(clean({ score: odd }).score).toBe(true);
        // Nothing rides along that is not a setting, what the game before this
        // one kept with them included.
        expect(clean({ speed: 1.5, taught: true, metSmall: true })).toEqual({ ...made, speed: 1.5 });
        expect(Object.keys(clean({ speed: 1, onload: 'alert(1)', __proto__: { admin: true } })).sort()).toEqual(Object.keys(made).sort());
        for (const junk of [null, undefined, 'settings', 7, [], [1, 2]]) expect(clean(junk)).toEqual(made);
    });

    test('and what is kept is cleaned on its way in as well', () => {
        const storage = fakeStorage();
        store(storage).setSettings({ speed: 50, extra: 'x', invert: 'no' });
        expect(JSON.parse(storage.data[KEYS.settings])).toEqual({ ...S.defaultSettings(LIMITS), speed: C.settings.speed.max });
    });

    test('storage that holds something that is not JSON is storage that holds nothing', () => {
        const kept = store(fakeStorage({ [KEYS.settings]: '{speed:' }));
        expect(kept.settings()).toEqual(S.defaultSettings(LIMITS));
    });
});

describe('a browser that will not keep anything', () => {
    test('storage that throws, or none at all, costs the visitor the memory and nothing else', () => {
        const refuses = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
        for (const kept of [store(refuses), store(null)]) {
            expect(kept.settings()).toEqual(S.defaultSettings(LIMITS));
            expect(kept.setSettings({ speed: 2 })).toBe(false);
        }
    });

    test('a storage that is full keeps what it had', () => {
        const storage = fakeStorage();
        store(storage).setSettings({ speed: 1.5 });
        const full = { ...storage, setItem: () => { throw new Error('quota'); } };
        expect(store(full).setSettings({ speed: 0.5 })).toBe(false);
        expect(store(storage).settings().speed).toBe(1.5);
    });
});
