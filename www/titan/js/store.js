// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * store.js - the three things the game keeps in this browser between visits.
 *
 *   the best winning time on each difficulty   (the seconds, nothing else)
 *   the difficulty chosen last
 *   the control settings                       (look speed, invert, calmer
 *                                               effects, tips on or off)
 *
 * All of it in local storage, none of it sent anywhere, and the privacy
 * policy names each (www/privacy.html, held by tests/privacy). "Forget my
 * best times" on the end card clears the first. Sound is NOT kept: it is off
 * on every arrival.
 *
 * WHATEVER IS IN STORAGE COMES BACK AS A REAL VALUE. A stored value is text
 * that anything may have written: an older version of this page, another tab
 * mid-write, a visitor in the developer tools. So nothing read here is
 * trusted. Every reader returns a value the game can use as it stands, and
 * an unreadable one is the default, quietly.
 *
 * A BROWSER MAY REFUSE STORAGE ALTOGETHER (a private window, a full disk, a
 * policy), by throwing. Every touch is behind a guard, and a game that
 * cannot remember is still a game.
 */

/** The difficulties a stored choice may name. */
export const DIFFICULTIES = Object.freeze(['easy', 'medium', 'hard', 'chaos']);

/** A stored difficulty, or null when it is not one. */
export function cleanDifficulty(raw) {
    return DIFFICULTIES.includes(raw) ? raw : null;
}

/** The settings a visitor has not touched. */
export function defaultSettings(limits) {
    return { lookSpeed: limits.lookSpeed.start, invert: false, calm: false, prompts: true, volume: limits.volume.start };
}

/**
 * Stored settings as real ones: a look speed inside its limits and on its
 * step, and three plain switches. Anything missing or mangled is its default.
 */
export function cleanSettings(raw, limits) {
    const out = defaultSettings(limits);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    const speed = Number(raw.lookSpeed);
    if (Number.isFinite(speed)) {
        const { min, max, step } = limits.lookSpeed;
        const held = Math.max(min, Math.min(max, speed));
        out.lookSpeed = Math.round(held / step) * step;
        // A step of a tenth leaves 0.7000000000000001 behind.
        out.lookSpeed = Math.round(out.lookSpeed * 1000) / 1000;
    }
    for (const key of ['invert', 'calm', 'prompts']) {
        if (typeof raw[key] === 'boolean') out[key] = raw[key];
    }
    // The sound's volume, inside its limits and on its step. (Whether the
    // sound is on is not a setting, and is never kept.)
    const volume = Number(raw.volume);
    if (raw.volume !== null && raw.volume !== '' && Number.isFinite(volume)) {
        const { min, max, step } = limits.volume;
        out.volume = Math.round(Math.round(Math.max(min, Math.min(max, volume)) / step) * step * 1000) / 1000;
    }
    return out;
}

/** A stored best time as seconds, or null: a real, positive, sane number. */
export function cleanBest(raw) {
    const seconds = Number(raw);
    return Number.isFinite(seconds) && seconds > 0 && seconds < 86400 ? seconds : null;
}

/** Every stored best time, as `{ easy, medium, hard, chaos }`, each seconds
 *  or null. */
export function cleanBests(raw) {
    const out = Object.fromEntries(DIFFICULTIES.map((difficulty) => [difficulty, null]));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const difficulty of DIFFICULTIES) out[difficulty] = cleanBest(raw[difficulty]);
    return out;
}

/**
 * The store, over `storage` (the browser's local storage, or anything with
 * its three methods). `keys` and `limits` are the config's.
 */
export function createStore(keys, limits, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
    const read = (key) => {
        try {
            return storage ? storage.getItem(key) : null;
        } catch (e) {
            return null;
        }
    };
    const parse = (key) => {
        const raw = read(key);
        if (raw === null || raw === undefined) return null;
        try {
            return JSON.parse(raw);
        } catch (e) {
            return null;
        }
    };
    const write = (key, value) => {
        try {
            if (storage) storage.setItem(key, value);
            return Boolean(storage);
        } catch (e) {
            return false;
        }
    };

    return {
        /** The difficulty chosen last, or null on a first visit. */
        difficulty() {
            return cleanDifficulty(read(keys.difficulty));
        },
        setDifficulty(difficulty) {
            const clean = cleanDifficulty(difficulty);
            return clean ? write(keys.difficulty, clean) : false;
        },
        settings() {
            return cleanSettings(parse(keys.settings), limits);
        },
        setSettings(settings) {
            return write(keys.settings, JSON.stringify(cleanSettings(settings, limits)));
        },
        /** The best winning time on each difficulty. */
        bests() {
            return cleanBests(parse(keys.best));
        },
        /**
         * A run was won in `seconds`. Kept if it is the first or the fastest
         * on that difficulty. Returns `{ best, previous, isNew }`.
         */
        recordBest(difficulty, seconds) {
            const all = cleanBests(parse(keys.best));
            const time = cleanBest(seconds);
            const which = cleanDifficulty(difficulty);
            if (!which || time === null) return { best: which ? all[which] : null, previous: which ? all[which] : null, isNew: false };
            const previous = all[which];
            const isNew = previous === null || time < previous;
            if (isNew) {
                all[which] = time;
                write(keys.best, JSON.stringify(all));
            }
            return { best: isNew ? time : previous, previous, isNew };
        },
        /** Forget every best time. The other two keys are left alone. */
        forgetBests() {
            try {
                if (storage) storage.removeItem(keys.best);
                return Boolean(storage);
            } catch (e) {
                return false;
            }
        }
    };
}
