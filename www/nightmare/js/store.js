// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * store.js - the three things the night keeps in this browser between
 * visits (PRD 16, PLANNING 16). The Titans' store, with this scene's own
 * fields.
 *
 *   the longest night on each difficulty   (an hour on the night's clock,
 *                                           and nothing else)
 *   the difficulty chosen last
 *   the settings                           (brightness, volume, look speed,
 *                                           inverted look, sounds shown on
 *                                           screen, and whether the lesson
 *                                           has been had)
 *
 * All of it in local storage, none of it sent anywhere, and the privacy
 * policy names each (www/privacy.html, held by tests/privacy). "Forget my
 * longest nights" in the settings clears the first. HOW THE VISITOR CHOSE
 * TO LISTEN IS NEVER KEPT: sound begins with a press, every visit.
 *
 * WHATEVER IS IN STORAGE COMES BACK AS A REAL VALUE. A stored value is text
 * that anything may have written: an older version of this page, another
 * tab mid-write, a visitor in the developer tools. So nothing read here is
 * trusted. Every reader returns a value the night can use as it stands, and
 * an unreadable one is the default, quietly.
 *
 * A BROWSER MAY REFUSE STORAGE ALTOGETHER (a private window, a full disk, a
 * policy), by throwing. Every touch is behind a guard, and a night that
 * cannot be remembered is still a night.
 */

/** The difficulties a stored choice may name. */
export const LEVELS = Object.freeze(['easy', 'medium', 'hard']);

/** A stored difficulty, or null when it is not one. */
export function cleanLevel(raw) {
    return LEVELS.includes(raw) ? raw : null;
}

/** A stored value as a number, or null: a number, or a string that is one.
 *  (Not whatever `Number` will take: an empty list is 0 to it, and a list
 *  of one number is that number.) */
function numberOf(raw) {
    if (typeof raw !== 'number' && (typeof raw !== 'string' || raw.trim() === '')) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
}

/** A number held inside `{ min, max }` and on its `step`, or null if it is
 *  not a number at all. */
function onStep(raw, { min, max, step }) {
    const n = numberOf(raw);
    if (n === null) return null;
    const held = Math.max(min, Math.min(max, n));
    // A step of a tenth leaves 0.7000000000000001 behind.
    return Math.round(Math.round(held / step) * step * 1000) / 1000;
}

/**
 * The settings a visitor has not touched. `limits` is
 * `{ speed, brightness, volume }`, each `{ min, max, step, start }`.
 */
export function defaultSettings(limits) {
    return {
        speed: limits.speed.start, invert: false, cues: true, brightness: limits.brightness.start,
        volume: limits.volume.start, taught: false,
        // The score (2026-12-23): a high note held is hard on some ears,
        // so it is a visitor's to turn off.
        score: true,
        // Which kinds have been met, and so explained, and whether the
        // first flare has been told of (config `words.tips`).
        // (`metKnock` was `metCaller` until a knock drew the fire down,
        // TASKS N7: it is worth telling again. `metGiant` is the tallest
        // one's, 2026-12-19.)
        metSmall: false, metGiant: false, metKnock: false, metFlare: false,
        // And what the fright teaches, once each (2026-12-20).
        metFalter: false, metRun: false, metBlackout: false, metFight: false, metFar: false
    };
}

/**
 * Stored settings as real ones: a look speed, a brightness and a volume
 * inside their limits and on their steps, and its plain switches. Anything missing or
 * mangled is its default.
 */
export function cleanSettings(raw, limits) {
    const out = defaultSettings(limits);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    const speed = onStep(raw.speed, limits.speed);
    if (speed !== null) out.speed = speed;
    const brightness = onStep(raw.brightness, limits.brightness);
    if (brightness !== null) out.brightness = brightness;
    const volume = onStep(raw.volume, limits.volume);
    if (volume !== null) out.volume = volume;
    for (const key of ['invert', 'cues', 'score', 'taught', 'metSmall', 'metGiant', 'metKnock', 'metFlare', 'metFalter', 'metRun', 'metBlackout', 'metFight', 'metFar']) {
        if (typeof raw[key] === 'boolean') out[key] = raw[key];
    }
    return out;
}

/**
 * A stored longest night as an hour on the night's clock, in whole minutes
 * after the midnight before, or null: a real number from the fall of night
 * (`clock.from`) to morning (`clock.to`).
 */
export function cleanBest(raw, clock) {
    const minutes = numberOf(raw);
    if (minutes === null || minutes < clock.from || minutes > clock.to) return null;
    return Math.floor(minutes);
}

/** Every stored longest night, as `{ easy, medium, hard }`, each minutes or
 *  null. */
export function cleanBests(raw, clock) {
    const out = Object.fromEntries(LEVELS.map((level) => [level, null]));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
    for (const level of LEVELS) out[level] = cleanBest(raw[level], clock);
    return out;
}

/**
 * The store, over `storage` (the browser's local storage, or anything with
 * its three methods). `keys` is the config's `storage`, `limits` the
 * settings' limits, and `clock` the night's (`arc.clock`).
 */
export function createStore(keys, limits, clock, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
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
        level() {
            return cleanLevel(read(keys.difficulty));
        },
        setLevel(level) {
            const clean = cleanLevel(level);
            return clean ? write(keys.difficulty, clean) : false;
        },
        settings() {
            return cleanSettings(parse(keys.settings), limits);
        },
        setSettings(settings) {
            return write(keys.settings, JSON.stringify(cleanSettings(settings, limits)));
        },
        /** The longest night on each difficulty. */
        bests() {
            return cleanBests(parse(keys.best), clock);
        },
        /**
         * A night on `level` ended at `minutes` on the clock (morning is
         * the clock's last minute). Kept if it is the first or the longest
         * there. Returns `{ best, previous, isNew }`. A NIGHT AS LONG AS
         * THE LONGEST IS NOT A NEW ONE: a second morning does not say
         * "your longest night so far".
         */
        recordNight(level, minutes) {
            const all = cleanBests(parse(keys.best), clock);
            const which = cleanLevel(level);
            const hour = cleanBest(minutes, clock);
            if (!which || hour === null) return { best: which ? all[which] : null, previous: which ? all[which] : null, isNew: false };
            const previous = all[which];
            const isNew = previous === null || hour > previous;
            if (isNew) {
                all[which] = hour;
                write(keys.best, JSON.stringify(all));
            }
            return { best: isNew ? hour : previous, previous, isNew };
        },
        /** Forget every longest night. The other two keys are left alone. */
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
