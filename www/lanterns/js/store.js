// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * store.js - what the walk keeps in this browser between visits: the
 * settings, and nothing else. (The Titans' store, with this scene's own
 * fields.) Brightness, volume, look speed, inverted look, whether sounds are
 * shown on screen, and whether the tension music plays.
 *
 * All of it in local storage, none of it sent anywhere, and the privacy
 * policy names it (www/privacy.html, held by tests/privacy). HOW THE VISITOR
 * CHOSE TO LISTEN IS NEVER KEPT: sound begins with a press, every visit.
 *
 * WHATEVER IS IN STORAGE COMES BACK AS A REAL VALUE. A stored value is text
 * that anything may have written: an older version of this page, another
 * tab mid-write, a visitor in the developer tools. So nothing read here is
 * trusted. The reader returns values the walk can use as they stand, and an
 * unreadable one is the default, quietly.
 *
 * A BROWSER MAY REFUSE STORAGE ALTOGETHER (a private window, a full disk, a
 * policy), by throwing. Every touch is behind a guard, and a walk that
 * cannot be remembered is still a walk.
 */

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
        volume: limits.volume.start,
        // (A high note held is hard on some ears, so the score is a
        // visitor's to turn off.)
        score: true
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
    for (const key of ['speed', 'brightness', 'volume']) {
        const n = onStep(raw[key], limits[key]);
        if (n !== null) out[key] = n;
    }
    for (const key of ['invert', 'cues', 'score']) if (typeof raw[key] === 'boolean') out[key] = raw[key];
    return out;
}

/**
 * The store, over `storage` (the browser's local storage, or anything with
 * its methods). `keys` is the config's `storage` and `limits` the settings'
 * limits.
 */
export function createStore(keys, limits, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
    return {
        settings() {
            try {
                return cleanSettings(JSON.parse(storage.getItem(keys.settings)), limits);
            } catch (e) {
                return defaultSettings(limits);
            }
        },
        setSettings(settings) {
            try {
                storage.setItem(keys.settings, JSON.stringify(cleanSettings(settings, limits)));
                return true;
            } catch (e) {
                return false;
            }
        }
    };
}
