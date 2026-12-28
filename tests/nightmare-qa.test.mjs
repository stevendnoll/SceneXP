// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The addresses the walk is checked at (www/nightmare/js/qa.js).
 *
 * The promise is that a visitor never finds one: only a page served from this
 * machine or the house network listens, and what it does not understand is left
 * as a visitor would have it. That main.js asks `isQaHost` first is
 * tests/nightmare-init.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const Q = await import('../www/nightmare/js/qa.js');

describe('who may ask', () => {
    test('this machine and the house network, and nobody else', () => {
        for (const hostname of ['localhost', '127.0.0.1', '[::1]', '', 'steves-mac.local', '192.168.1.20', '10.0.0.7', '172.16.4.4', '172.31.255.1']) {
            expect(`${hostname} ${Q.isQaHost({ hostname })}`).toBe(`${hostname} true`);
        }
        for (const hostname of ['www.scenexp.com', 'scenexp.com', '172.32.0.1', '172.15.0.1', '11.0.0.1', '192.169.1.1', '8.8.8.8', 'localhost.evil.com', 'local']) {
            expect(`${hostname} ${Q.isQaHost({ hostname })}`).toBe(`${hostname} false`);
        }
        expect(Q.isQaHost(null)).toBe(false);
    });
});

describe('what an address asks for', () => {
    test('nothing asked for is the page as a visitor gets it', () => {
        expect(Q.qaOptions('', C)).toEqual(Q.NO_QA);
        expect(Q.qaOptions(null, C)).toEqual(Q.NO_QA);
        expect(Q.NO_QA).toEqual({
            lanterns: 0, seed: null, trip: null, opening: true, shadows: true, brightness: null, listen: null, stats: false, board: false
        });
        expect(Object.isFrozen(Q.NO_QA)).toBe(true);
    });

    test('ALL OF THEM AT ONCE, each by its own name', () => {
        expect(Q.qaOptions('?lanterns=3&seed=47&trip=first&opening=off&shadows=off&brightness=1.5&listen=headphones&stats&board', C)).toEqual({
            lanterns: 3, seed: 47, trip: 'first', opening: false, shadows: false, brightness: 1.5, listen: 'headphones', stats: true, board: true
        });
    });

    test('ONE THAT MEANS NOTHING IS NOTHING: a visitor\'s own link, an address of the game before this one, and a value there is not', () => {
        for (const search of [
            '?utm_source=x', '?seated', '?walk', '?proof=2', '?figure=1', '?level=hard', '?ending=won',
            '?seed=4.5', '?seed=-3', '?seed=', '?trip=2', '?opening', '?opening=no', '?shadows=yes', '?brightness=bright', '?brightness=',
            '?listen=loud', '?listen=none', '?lanterns=toString', '?__proto__=1'
        ]) expect([search, Q.qaOptions(search, C)]).toEqual([search, Q.NO_QA]);
        for (const bad of ['0', '6', '-1', '2.5', 'two', '']) expect(Q.qaOptions(`?lanterns=${bad}`, C).lanterns).toBe(0);
    });

    test('as many lanterns as there are to have lit, a seed of nothing, and a brightness held to its limits', () => {
        expect([1, 2, 3, 4, 5].map((n) => Q.qaOptions(`?lanterns=${n}`, C).lanterns)).toEqual([1, 2, 3, 4, 5]);
        expect(Q.qaOptions('?seed=0', C).seed).toBe(0);
        expect(Q.qaOptions('?brightness=99', C).brightness).toBe(C.night.brightness.most);
        expect(Q.qaOptions('?brightness=0', C).brightness).toBe(C.night.brightness.least);
        expect(Q.qaOptions('?listen=speakers', C).listen).toBe('speakers');
        expect(Q.qaOptions('?stats=1', C).stats).toBe(true);
    });
});

test('THE READOUT: the frame rate and the slowest frame, the resolution, what was drawn and how', () => {
    expect(Q.fpsOf(30, 0.5)).toBe(60);
    expect(Q.fpsOf(30, 0)).toBe(0);
    const lines = Q.statsLines({
        fps: 58.84, worstMs: 31.26, readout: { ratio: 1.5, ceiling: 2 }, calls: 41, triangles: 38600,
        width: 390, height: 844, shadows: true, mobile: true, workMs: 3.14,
        all: { frames: 5400, seconds: 100, slow: 7, worst: 0.0834, scale: 0.614, loaded: 2.34 }
    });
    // (And the last of them is the whole visit, for one picture at the end of it.)
    expect(lines).toEqual([
        '58.8 fps · worst 31.3 ms', 'ratio 1.50 of 2.00 · 585 x 1266 px', '41 draws · 39k tris', 'shadows on · phone · page 3.1 ms',
        'ALL 54.0 fps · 7 slow · worst 83 ms · least 61% · loaded 2.3 s'
    ]);
    expect(Q.statsLines({
        fps: 60, worstMs: 16.7, readout: { ratio: 2, ceiling: 2 }, calls: 30, triangles: 400, width: 1280, height: 720, shadows: false, mobile: false
    }).slice(3)).toEqual(['shadows off · desktop · page 0.0 ms']);
});
