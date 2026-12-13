// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * How a night is told (www/nightmare/js/ending.js, PRD 4.8): the hour as
 * words, which side it came from, and every line of the end card.
 *
 * The card is read once, by somebody who has just been frightened, so what
 * is held here is that each line is TRUE OF THE NIGHT IT IS SHOWN FOR: the
 * hour is the hour, the side is the side as the visitor was facing, and a
 * night that was not their longest is never called their longest.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const E = await import('../www/nightmare/js/ending.js');

const W = C.words;
const CLOCK = C.arc.clock;
const DEG = Math.PI / 180;
const hour = (h, m = 0) => (h < 12 ? h + 24 : h) * 60 + m;

describe('the hour, as words', () => {
    test('from ten in the evening to six in the morning, as a clock on the wall would say it', () => {
        expect(E.clockWords(hour(22))).toBe('10:00 p.m.');
        expect(E.clockWords(hour(23, 59))).toBe('11:59 p.m.');
        expect(E.clockWords(hour(0))).toBe('12:00 a.m.');
        expect(E.clockWords(hour(0, 7))).toBe('12:07 a.m.');
        expect(E.clockWords(hour(3, 12))).toBe('3:12 a.m.');
        expect(E.clockWords(hour(6))).toBe('6:00 a.m.');
        // The part of a minute is not said.
        expect(E.clockWords(hour(3, 12) + 0.99)).toBe('3:12 a.m.');
    });

    test('over the view it is said to the ten minutes, so it is a clock and not a stopwatch', () => {
        expect(E.clockWords(hour(3, 12), 10)).toBe('3:10 a.m.');
        expect(E.clockWords(hour(3, 19.9), 10)).toBe('3:10 a.m.');
        expect(E.clockWords(hour(3, 20), 10)).toBe('3:20 a.m.');
        expect(E.clockWords(hour(23, 58), 10)).toBe('11:50 p.m.');
        expect(E.clockWords(hour(0, 4), 5)).toBe('12:00 a.m.');
        // It never runs backward as the night goes on.
        let last = -1;
        for (let m = CLOCK.from; m <= CLOCK.to; m += 0.37) {
            const shown = Math.floor(m / 10) * 10;
            expect(shown).toBeGreaterThanOrEqual(last);
            last = shown;
        }
    });

    test('an hour as it turns: eleven, midnight, and the small hours', () => {
        expect(E.hourWords(23, W.status)).toBe('It is 11 p.m.');
        expect(E.hourWords(0, W.status)).toBe('It is midnight.');
        expect(E.hourWords(24, W.status)).toBe('It is midnight.');
        expect(E.hourWords(1, W.status)).toBe('It is 1 a.m.');
        expect(E.hourWords(27, W.status)).toBe('It is 3 a.m.');
        expect(E.hourWords(5, W.status)).toBe('It is 5 a.m.');
        expect(E.hourWords(12, W.status)).toBe('It is 12 p.m.');
    });

    test('a place in a line is filled, and a place nobody filled is left to be seen', () => {
        expect(E.fill('It is {hour}.', { hour: '2 a.m.' })).toBe('It is 2 a.m.');
        expect(E.fill('On {level} at {clock}, {level}.', { level: 'Hard', clock: '1:00 a.m.' })).toBe('On Hard at 1:00 a.m., Hard.');
        expect(E.fill('It is {hour}.')).toBe('It is {hour}.');
        expect(E.fill('Plain.', { hour: 'x' })).toBe('Plain.');
        expect(E.fill('It is {constructor}.', {})).toBe('It is {constructor}.');
        // AN HOUR BRINGS ITS OWN PERIOD: at the end of a sentence there is
        // one, and in the middle of a line the next sentence still starts.
        expect(E.fill('You lasted until {clock}.', { clock: '11:42 p.m.' })).toBe('You lasted until 11:42 p.m.');
        expect(E.fill('Paused at {clock}. The night will wait.', { clock: '3:10 a.m.' })).toBe('Paused at 3:10 a.m. The night will wait.');
        expect(E.fill('Until {clock} by the fire.', { clock: '1:00 a.m.' })).toBe('Until 1:00 a.m. by the fire.');
    });
});

describe('which side it came from', () => {
    test('six ways to say it, by how far round from where the visitor was looking', () => {
        const side = (degrees) => E.sideOfCatch(degrees * DEG);
        expect(side(0)).toBe('ahead');
        expect(side(29)).toBe('ahead');
        expect(side(-29)).toBe('ahead');
        expect(side(45)).toBe('right');
        expect(side(-90)).toBe('left');
        expect(side(109)).toBe('right');
        expect(side(120)).toBe('behindRight');
        expect(side(-140)).toBe('behindLeft');
        expect(side(165)).toBe('behind');
        expect(side(-165)).toBe('behind');
        expect(side(180)).toBe('behind');
        // However the angle is written.
        expect(side(360 + 45)).toBe('right');
        expect(side(-360 - 90)).toBe('left');
        expect(side(540)).toBe('behind');
        // Every one of them has its line.
        for (const degrees of [0, 60, -60, 130, -130, 180]) expect(W.end.from[side(degrees)]).toMatch(/^It reached you from /);
        expect(Object.keys(W.end.from).sort()).toEqual(['ahead', 'behind', 'behindLeft', 'behindRight', 'left', 'right']);
    });

    test('IT IS THE SIDE AS THE VISITOR WAS FACING, not as the camp is laid out', () => {
        const from = (at, yawDegrees) => E.sideOfCatch(E.bearingFromView(at, yawDegrees * DEG));
        // One standing behind the seat (the fire is ahead, down -z).
        const behind = [0, 1.6, 1];
        expect(from(behind, 0)).toBe('behind');
        expect(from(behind, 180)).toBe('ahead');
        expect(from(behind, 90)).toBe('right');
        expect(from(behind, -90)).toBe('left');
        // One on the seat's right hand.
        const right = [1, 1.6, 0];
        expect(from(right, 0)).toBe('right');
        expect(from(right, 90)).toBe('ahead');
        expect(from(right, 180)).toBe('left');
        expect(from(right, -90)).toBe('behind');
        expect(from([0.7, 1.6, 0.7], 0)).toBe('behindRight');
        expect(from([-0.7, 1.6, 0.7], 0)).toBe('behindLeft');
        expect(E.bearingFromView([0, 0, -1], 0)).toBeCloseTo(0, 12);
        expect(E.bearingFromView([1, 0, 0], 0)).toBeCloseTo(Math.PI / 2, 12);
    });
});

describe('what a night comes to', () => {
    test('a morning is a morning, and has no side', () => {
        const night = { phase: 'won', level: 'medium', caught: null };
        expect(E.resultOf(night, { yaw: 1 }, CLOCK.to)).toEqual({ won: true, level: 'medium', minutes: CLOCK.to, side: null });
    });

    test('a night that was lost is the minute it was lost at and the side it came from', () => {
        const night = { phase: 'lost', level: 'hard', caught: { id: 3, at: [0, 1.6, 1] } };
        expect(E.resultOf(night, { yaw: 0 }, hour(1, 17) + 0.6)).toEqual({ won: false, level: 'hard', minutes: hour(1, 17), side: 'behind' });
        expect(E.resultOf(night, { yaw: Math.PI / 2 }, hour(1, 17)).side).toBe('right');
        // A night that ended with nobody there to end it has no side to say.
        expect(E.resultOf({ phase: 'lost', level: 'easy', caught: null }, { yaw: 0 }, hour(23)).side).toBe(null);
    });
});

describe('THE END CARD', () => {
    const lost = (minutes, side = 'behind') => ({ won: false, level: 'easy', minutes, side });
    const won = { won: true, level: 'easy', minutes: CLOCK.to, side: null };
    const told = (result, record, name = 'Easy') => E.endWords(result, record, name, W.end, CLOCK.to);

    test('a first night, lost: how long, from where, and that it is the first', () => {
        expect(told(lost(hour(23, 42)), { best: hour(23, 42), previous: null, isNew: true })).toEqual({
            title: 'You lasted until 11:42 p.m.',
            words: 'It reached you from right behind you.',
            best: 'That is your first night on Easy.',
            share: 'I lasted until 11:42 p.m. by the fire. Can you make it to morning?'
        });
    });

    test('a longer night than before is called the longest, and ONLY a longer one is', () => {
        const longer = told(lost(hour(2, 5), 'left'), { best: hour(2, 5), previous: hour(23, 42), isNew: true }, 'Hard');
        expect(longer.best).toBe('That is your longest night on Hard so far.');
        expect(longer.words).toBe('It reached you from your left.');
        const shorter = told(lost(hour(23, 10), 'ahead'), { best: hour(2, 5), previous: hour(2, 5), isNew: false }, 'Hard');
        expect(shorter.title).toBe('You lasted until 11:10 p.m.');
        expect(shorter.best).toBe('Your longest night on Hard so far ended at 2:05 a.m.');
        expect(shorter.words).toBe('It reached you from just outside your light.');
        // The hour in that line is the longest night's, and the title's is this one's.
        expect(shorter.best).not.toMatch(/11:10/);
    });

    test('a first morning, and a morning after that', () => {
        expect(told(won, { best: CLOCK.to, previous: hour(4), isNew: true }, 'Medium')).toEqual({
            title: 'You made it to morning.',
            words: 'They are still standing where the first light found them.',
            best: 'That is your first morning on Medium.',
            share: 'I made it to morning by the fire. Can you?'
        });
        expect(told(won, { best: CLOCK.to, previous: CLOCK.to, isNew: false }, 'Medium').best).toBe('You have made it to morning on Medium before.');
        // Lost, on a difficulty already won.
        expect(told(lost(hour(1)), { best: CLOCK.to, previous: CLOCK.to, isNew: false }, 'Medium').best).toBe('You have made it to morning on Medium before.');
    });

    test('a browser that kept nothing still gets a card that reads right', () => {
        const none = told(lost(hour(1), null), { best: null, previous: null, isNew: false });
        expect(none.title).toBe('You lasted until 1:00 a.m.');
        expect(none.words).toBe('');
        expect(none.best).toBe('');
    });

    test('EVERY CARD THERE CAN BE is whole sentences, with no place left unfilled and nobody named', () => {
        const records = [
            { best: hour(1), previous: null, isNew: true }, { best: hour(1), previous: hour(23), isNew: true },
            { best: hour(3), previous: hour(3), isNew: false }, { best: CLOCK.to, previous: CLOCK.to, isNew: false },
            { best: CLOCK.to, previous: hour(2), isNew: true }, { best: null, previous: null, isNew: false }
        ];
        const results = [won, ...Object.keys(W.end.from).map((side) => lost(hour(1), side))];
        let cards = 0;
        for (const result of results) {
            for (const record of records) {
                for (const name of Object.values(C.levels).map((level) => level.name)) {
                    const card = told(result, record, name);
                    for (const line of Object.values(card)) {
                        if (line === '') continue;
                        expect(line).toMatch(/^[A-Z].*[.?]$/);
                        expect(line).not.toMatch(/[{}—–;!]|undefined|null|NaN/);
                        expect(line).not.toMatch(/figure|watcher|monster|creature|statue/i);
                    }
                    expect(card.title.length).toBeLessThanOrEqual(40);
                    cards += 1;
                }
            }
        }
        expect(cards).toBe(7 * 6 * 3);
        expect(Object.values(C.levels).map((level) => level.name)).toEqual(['Easy', 'Medium', 'Hard']);
    });
});

describe('the pause and the welcome', () => {
    test('the pause says what hour it is, to the five minutes, or that it is still dusk', () => {
        expect(E.pauseWords(null, W.pause)).toBe('Paused at dusk. The night will wait for you.');
        expect(E.pauseWords(hour(3, 12), W.pause)).toBe('Paused at 3:10 a.m. The night will wait for you.');
        expect(E.pauseWords(hour(22), W.pause)).toBe('Paused at 10:00 p.m. The night will wait for you.');
    });

    test('a visitor who has been here before is welcomed back with their longest night, and one who has not is not', () => {
        const welcome = (best, name = 'Easy') => E.welcomeWords(best, name, W.welcome, CLOCK.to);
        expect(welcome(null)).toBe('');
        expect(welcome(undefined)).toBe('');
        expect(welcome(hour(3, 12))).toBe('Welcome back. Your longest night on Easy so far ended at 3:12 a.m.');
        expect(welcome(CLOCK.to, 'Hard')).toBe('Welcome back. You have made it to morning on Hard.');
    });
});
