// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * ending.js - how a night is told (PRD 4.8, 10.3). Pure: no THREE, no DOM.
 * The hour as words, where it came from, and what the end card, the pause
 * card and the welcome say about a night. The staged endings themselves
 * (the silence, the glimpse, the morning) are N6's `finale.js`.
 *
 * A FAIR DEATH NAMES ITS DIRECTION (PRD principle 7). The end card says
 * where the figure that reached the seat came from, AS THE VISITOR WAS
 * FACING at that moment, the same sides the sound cues use. "From behind,
 * on your left" is something they can do differently next time.
 *
 * THE WORDS THEMSELVES ARE THE CONFIG'S (`words`), so one test holds the
 * house style over every line a visitor reads. This file only chooses a
 * line and fills in its hour and its night's name.
 */

/**
 * An hour on the night's clock as a visitor reads it: "10:00 p.m.",
 * "12:05 a.m.", "3:12 a.m.". `minutes` is minutes after the midnight
 * before the night began, so ten in the evening is 1320 and six the next
 * morning 1800. `every` rounds down to that many minutes, for a clock on
 * the screen that should not tick like a stopwatch.
 */
export function clockWords(minutes, every = 1) {
    const whole = Math.max(0, Math.floor(minutes / every) * every);
    const hour = Math.floor(whole / 60) % 24;
    const minute = Math.floor(whole % 60);
    const twelve = hour % 12 === 0 ? 12 : hour % 12;
    return `${twelve}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'a.m.' : 'p.m.'}`;
}

/**
 * A line with its `{name}` places filled from `values`. An hour ends in a
 * period of its own ("3:12 a.m."), so where one closes a sentence the two
 * periods are one.
 */
export function fill(line, values = {}) {
    return String(line)
        .replace(/\{(\w+)\}/g, (whole, name) => (Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : whole))
        .replace(/\.{2,}/g, '.');
}

/** The status line's words as an hour turns: "It is 11 p.m.", and midnight
 *  by its own name. `hour` is 0 to 23, and `words` the config's
 *  `words.status`. */
export function hourWords(hour, words) {
    const h = ((Math.floor(hour) % 24) + 24) % 24;
    if (h === 0) return words.midnight;
    return fill(words.hour, { hour: `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'a.m.' : 'p.m.'}` });
}

const DEG = Math.PI / 180;

/** How many of them are out there, as a sentence: for a visitor who hears
 *  a flare or a stroke of lightning rather than sees by it. `words` is the
 *  config's `words.status`. */
export function outThere(count, words) {
    if (!(count > 0)) return words.nobodyOut;
    if (count === 1) return words.oneOut;
    return fill(words.manyOut, { count: words.numbers[count] || String(count) });
}

/**
 * The side a catch came from, for a bearing from the view in radians
 * (positive to the right, PI behind): `ahead`, `left`, `right`,
 * `behindLeft`, `behindRight` or `behind`.
 */
export function sideOfCatch(bearing) {
    const turn = Math.PI * 2;
    const b = ((bearing + Math.PI) % turn + turn) % turn - Math.PI;
    const off = Math.abs(b);
    if (off <= 30 * DEG) return 'ahead';
    if (off >= 160 * DEG) return 'behind';
    if (off >= 110 * DEG) return b > 0 ? 'behindRight' : 'behindLeft';
    return b > 0 ? 'right' : 'left';
}

/** Where a point `[x, y, z]` is from a view at the seat, in radians:
 *  positive to the right, and PI behind. */
export function bearingFromView(at, yaw) {
    const right = at[0] * Math.cos(yaw) + at[2] * Math.sin(yaw);
    const ahead = at[0] * Math.sin(yaw) - at[2] * Math.cos(yaw);
    return Math.atan2(right, ahead);
}

/**
 * A night that has ended, as a record: `{ won, level, minutes, side }`.
 * `minutes` is the hour it ended on the night's clock (whole minutes, the
 * clock's last for a morning), and `side` where the figure that reached
 * the seat came from as the view stood, or null for a night that was won.
 * `clock` is the hour the night's clock showed (night.js clockAt).
 */
export function resultOf(night, view, clock) {
    const won = night.phase === 'won';
    const caught = night.caught;
    return {
        won,
        level: night.level,
        minutes: Math.floor(clock),
        side: !won && caught ? sideOfCatch(bearingFromView(caught.at, view.yaw)) : null
    };
}

/**
 * The end card's words for a result: `{ title, words, best, share }`.
 * `record` is the store's answer for this night (`{ best, previous,
 * isNew }`), `name` the difficulty as it is shown, `words` the config's
 * `words.end`, and `morning` the clock's last minute.
 */
export function endWords(result, record, name, words, morning) {
    const clock = clockWords(result.minutes);
    const values = { clock, level: name };
    const title = result.won ? words.won : fill(words.lost, values);
    const line = result.won ? words.wonNote : (words.from[result.side] || '');
    let best;
    if (record.isNew) {
        if (result.won) best = words.best.firstMorning;
        else best = record.previous === null ? words.best.first : words.best.longest;
    } else if (record.best !== null && record.best >= morning) {
        best = words.best.morning;
    } else if (record.best !== null) {
        best = fill(words.best.short, { ...values, clock: clockWords(record.best) });
    } else {
        best = '';
    }
    return {
        title,
        words: line,
        best: fill(best, values),
        share: result.won ? words.share.won : fill(words.share.lost, values)
    };
}

/** The pause card's words: where the night stands. `clock` is the hour, or
 *  null at dusk. `words` is the config's `words.pause`. */
export function pauseWords(clock, words) {
    return clock === null ? words.dusk : fill(words.at, { clock: clockWords(clock, 5) });
}

/** The welcome's line for a visitor who has been here before, or nothing.
 *  `best` is their longest night on this difficulty, in minutes, or null.
 *  `words` is the config's `words.welcome`. */
export function welcomeWords(best, name, words, morning) {
    if (best === null || best === undefined) return '';
    if (best >= morning) return fill(words.morning, { level: name });
    return fill(words.best, { level: name, clock: clockWords(best) });
}
