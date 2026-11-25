// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The three things the game keeps between visits (www/titan/js/store.js).
 *
 * WHATEVER IS IN STORAGE COMES BACK AS A REAL VALUE. A stored value is text
 * anything may have written, so every reader is fed junk here and must hand
 * back something the game can use as it stands. And a browser may refuse
 * storage altogether, by throwing, which must cost the visitor nothing but
 * the memory.
 *
 * The privacy policy names what is kept (www/privacy.html, tests/privacy).
 * This file holds that what is kept is ONLY that: three keys, and under
 * each nothing but the numbers and switches the policy describes.
 */
const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    DIFFICULTIES, cleanDifficulty, defaultSettings, cleanSettings, cleanBest, cleanBests, createStore
} = await import('../www/titan/js/store.js');

const KEYS = CONFIG.storage;
const LIMITS = CONFIG.settings;

/** A stand-in for local storage that records what was written. */
function memory(seed = {}) {
    const held = new Map(Object.entries(seed));
    return {
        held,
        getItem: (key) => (held.has(key) ? held.get(key) : null),
        setItem: (key, value) => { held.set(key, String(value)); },
        removeItem: (key) => { held.delete(key); }
    };
}

const JUNK = [undefined, null, '', 'null', '{', '[]', '42', '"easy"', 'true', '{"a":1}', 'NaN', '<script>', '{"lookSpeed":{}}', '{"easy":"fast"}'];

describe('what comes back from storage is real, whatever went in', () => {
    test('a difficulty is one of the three, or Chaos, or nothing', () => {
        expect(DIFFICULTIES).toEqual(['easy', 'medium', 'hard', 'chaos']);
        for (const level of DIFFICULTIES) expect(cleanDifficulty(level)).toBe(level);
        for (const junk of [...JUNK, 'Easy', 'nightmare', 0, {}]) expect(cleanDifficulty(junk)).toBeNull();
    });

    test('settings: a look speed and a sound volume inside their limits and on their steps, and three plain switches', () => {
        const fresh = defaultSettings(LIMITS);
        expect(fresh).toEqual({ lookSpeed: LIMITS.lookSpeed.start, invert: false, calm: false, prompts: true, volume: LIMITS.volume.start });
        for (const junk of [...JUNK, 7, 'x', []]) expect(cleanSettings(junk, LIMITS)).toEqual(fresh);
        expect(cleanSettings({ lookSpeed: 1.8, invert: true, calm: true, prompts: false, volume: 0.35 }, LIMITS))
            .toEqual({ lookSpeed: 1.8, invert: true, calm: true, prompts: false, volume: 0.35 });
        // The volume: held to its range, put on its step, and nothing that
        // is not a number (an empty box is not silence).
        expect(cleanSettings({ volume: 4 }, LIMITS).volume).toBe(LIMITS.volume.max);
        expect(cleanSettings({ volume: -1 }, LIMITS).volume).toBe(LIMITS.volume.min);
        expect(cleanSettings({ volume: 0.33 }, LIMITS).volume).toBe(0.35);
        expect(cleanSettings({ volume: '0.6' }, LIMITS).volume).toBe(0.6);
        expect(cleanSettings({ volume: 0 }, LIMITS).volume).toBe(0);
        for (const junk of ['', null, 'loud', NaN, {}]) expect([junk, cleanSettings({ volume: junk }, LIMITS).volume]).toEqual([junk, LIMITS.volume.start]);
        // Every step of the slider survives a round trip exactly.
        for (let v = 0; v <= 1 + 1e-9; v += LIMITS.volume.step) {
            const kept = cleanSettings({ volume: v }, LIMITS).volume;
            expect(cleanSettings({ volume: kept }, LIMITS).volume).toBe(kept);
            expect(Math.abs(kept - v)).toBeLessThan(1e-9);
        }
        // Out of range is held to the range, and off the step is put on it.
        expect(cleanSettings({ lookSpeed: 99 }, LIMITS).lookSpeed).toBe(LIMITS.lookSpeed.max);
        expect(cleanSettings({ lookSpeed: -4 }, LIMITS).lookSpeed).toBe(LIMITS.lookSpeed.min);
        expect(cleanSettings({ lookSpeed: 1.234 }, LIMITS).lookSpeed).toBe(1.2);
        expect(cleanSettings({ lookSpeed: '0.7' }, LIMITS).lookSpeed).toBe(0.7);
        // A switch that is not a plain true or false is its default.
        expect(cleanSettings({ invert: 'yes', calm: 1, prompts: 0 }, LIMITS)).toEqual(fresh);
        // And nothing else that was in there comes along.
        expect(Object.keys(cleanSettings({ lookSpeed: 1, extra: 'x', __proto__: { y: 1 } }, LIMITS))).toEqual(['lookSpeed', 'invert', 'calm', 'prompts', 'volume']);
        // And whether the sound is on is not a setting: it is never kept.
        expect(cleanSettings({ sound: true, on: true }, LIMITS)).toEqual(fresh);
    });

    test('every step of the look speed slider survives a round trip exactly', () => {
        const { min, max, step } = LIMITS.lookSpeed;
        for (let i = 0; min + i * step <= max + 1e-9; i++) {
            const value = Math.round((min + i * step) * 10) / 10;
            expect(cleanSettings({ lookSpeed: value }, LIMITS).lookSpeed).toBe(value);
            expect(cleanSettings(JSON.parse(JSON.stringify({ lookSpeed: value })), LIMITS).lookSpeed.toFixed(1)).toBe(value.toFixed(1));
        }
    });

    test('a best time is a real, positive number of seconds, or nothing', () => {
        expect(cleanBest(263.4)).toBe(263.4);
        expect(cleanBest('412')).toBe(412);
        for (const junk of [0, -5, NaN, Infinity, 'fast', null, undefined, {}, 1e9]) expect(cleanBest(junk)).toBeNull();
        expect(cleanBests({ easy: 200, medium: 'x', hard: -1, apex: 5, chaos: 410 })).toEqual({ easy: 200, medium: null, hard: null, chaos: 410 });
        for (const junk of JUNK) expect(cleanBests(junk)).toEqual({ easy: null, medium: null, hard: null, chaos: null });
    });
});

describe('the store', () => {
    test('a first visit: no difficulty, the default settings, no best times, and nothing written', () => {
        const storage = memory();
        const store = createStore(KEYS, LIMITS, storage);
        expect(store.difficulty()).toBeNull();
        expect(store.settings()).toEqual(defaultSettings(LIMITS));
        expect(store.bests()).toEqual({ easy: null, medium: null, hard: null, chaos: null });
        expect(storage.held.size).toBe(0);
    });

    test('what is kept is read back, and it is kept under the game\'s own three keys and nowhere else', () => {
        const storage = memory();
        const store = createStore(KEYS, LIMITS, storage);
        expect(store.setDifficulty('hard')).toBe(true);
        expect(store.setSettings({ lookSpeed: 2, invert: true, calm: false, prompts: false, volume: 0.4 })).toBe(true);
        store.recordBest('medium', 301.5);
        expect([...storage.held.keys()].sort()).toEqual([KEYS.best, KEYS.difficulty, KEYS.settings].sort());
        for (const key of storage.held.keys()) expect(key).toMatch(/^scenexp\.titan\./);
        const again = createStore(KEYS, LIMITS, storage);
        expect(again.difficulty()).toBe('hard');
        expect(again.settings()).toEqual({ lookSpeed: 2, invert: true, calm: false, prompts: false, volume: 0.4 });
        expect(again.bests()).toEqual({ easy: null, medium: 301.5, hard: null, chaos: null });
    });

    test('ONLY WHAT THE POLICY SAYS IS KEPT: seconds, a difficulty, a speed, three switches and a volume', () => {
        const storage = memory();
        const store = createStore(KEYS, LIMITS, storage);
        store.setDifficulty('easy');
        store.setSettings({ lookSpeed: 1.5, invert: false, calm: true, prompts: true, volume: 0.7, sound: true, name: 'Ada', when: Date.now() });
        store.recordBest('easy', 199);
        expect(storage.held.get(KEYS.difficulty)).toBe('easy');
        expect(JSON.parse(storage.held.get(KEYS.settings))).toEqual({ lookSpeed: 1.5, invert: false, calm: true, prompts: true, volume: 0.7 });
        expect(JSON.parse(storage.held.get(KEYS.best))).toEqual({ easy: 199, medium: null, hard: null, chaos: null });
    });

    test('a difficulty that is not one is not kept', () => {
        const storage = memory();
        const store = createStore(KEYS, LIMITS, storage);
        expect(store.setDifficulty('nightmare')).toBe(false);
        expect(storage.held.size).toBe(0);
    });

    test('a best time is kept if it is the first or the fastest, for its own difficulty', () => {
        const store = createStore(KEYS, LIMITS, memory());
        expect(store.recordBest('easy', 240)).toEqual({ best: 240, previous: null, isNew: true });
        expect(store.recordBest('easy', 260)).toEqual({ best: 240, previous: 240, isNew: false });
        expect(store.recordBest('easy', 240)).toEqual({ best: 240, previous: 240, isNew: false });
        expect(store.recordBest('easy', 199.5)).toEqual({ best: 199.5, previous: 240, isNew: true });
        // Another difficulty has its own.
        expect(store.recordBest('hard', 500)).toEqual({ best: 500, previous: null, isNew: true });
        expect(store.bests()).toEqual({ easy: 199.5, medium: null, hard: 500, chaos: null });
        // Nonsense is not a time, and not a difficulty.
        expect(store.recordBest('easy', -3).isNew).toBe(false);
        expect(store.recordBest('easy', NaN).isNew).toBe(false);
        expect(store.recordBest('apex', 10)).toEqual({ best: null, previous: null, isNew: false });
        expect(store.bests().easy).toBe(199.5);
    });

    test('Forget my best times clears them, and leaves the other two alone', () => {
        const storage = memory();
        const store = createStore(KEYS, LIMITS, storage);
        store.setDifficulty('medium');
        store.setSettings({ lookSpeed: 1.3, invert: true, calm: false, prompts: true });
        store.recordBest('medium', 300);
        expect(store.forgetBests()).toBe(true);
        expect(store.bests()).toEqual({ easy: null, medium: null, hard: null, chaos: null });
        expect(storage.held.has(KEYS.best)).toBe(false);
        expect(store.difficulty()).toBe('medium');
        expect(store.settings().invert).toBe(true);
    });

    test('junk under every key is read as a first visit', () => {
        for (const junk of JUNK.filter((j) => typeof j === 'string')) {
            const store = createStore(KEYS, LIMITS, memory({ [KEYS.best]: junk, [KEYS.difficulty]: junk, [KEYS.settings]: junk }));
            expect([junk, store.difficulty()]).toEqual([junk, null]);
            expect(store.settings()).toEqual(defaultSettings(LIMITS));
            expect(store.bests()).toEqual({ easy: null, medium: null, hard: null, chaos: null });
        }
    });

    test('A BROWSER THAT REFUSES STORAGE costs the visitor nothing but the memory', () => {
        const refuses = {
            getItem() { throw new Error('denied'); },
            setItem() { throw new Error('full'); },
            removeItem() { throw new Error('denied'); }
        };
        const store = createStore(KEYS, LIMITS, refuses);
        expect(store.difficulty()).toBeNull();
        expect(store.settings()).toEqual(defaultSettings(LIMITS));
        expect(store.bests()).toEqual({ easy: null, medium: null, hard: null, chaos: null });
        expect(store.setDifficulty('hard')).toBe(false);
        expect(store.setSettings({ lookSpeed: 2 })).toBe(false);
        expect(store.recordBest('easy', 100)).toEqual({ best: 100, previous: null, isNew: true });
        expect(store.forgetBests()).toBe(false);
        // And none at all (no window): the same.
        const none = createStore(KEYS, LIMITS, null);
        expect(none.settings()).toEqual(defaultSettings(LIMITS));
        expect(none.setDifficulty('easy')).toBe(false);
        expect(none.forgetBests()).toBe(false);
        expect(none.bests().easy).toBeNull();
    });
});
