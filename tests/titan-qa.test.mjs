// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The screenshot states (www/titan/js/qa.js): which hosts may use them, and
 * what an address asks for.
 *
 * The rule that matters most is the first: none of it is reachable from the
 * public site. The second is that a mistyped address is the ordinary page,
 * never a broken one, since these addresses are typed by hand on a phone.
 */
const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { isQaHost, qaOptions, NO_QA, fpsOf, statsLines } = await import('../www/titan/js/qa.js');

const ask = (search) => qaOptions(search, CONFIG);

describe('who may use them', () => {
    test('this machine and the house network, and never the public site', () => {
        for (const hostname of ['localhost', '127.0.0.1', '[::1]', '', 'steves-mac.local', '192.168.1.20', '10.0.0.7', '172.16.4.4', '172.31.255.1']) {
            expect([hostname, isQaHost({ hostname })]).toEqual([hostname, true]);
        }
        for (const hostname of ['www.scenexp.com', 'scenexp.com', '172.32.0.1', '172.15.0.1', '192.169.1.1', '11.0.0.1', '8.8.8.8', 'localhost.evil.com', 'local']) {
            expect([hostname, isQaHost({ hostname })]).toEqual([hostname, false]);
        }
        expect(isQaHost(null)).toBe(false);
    });
});

describe('what an address asks for', () => {
    test('nothing asked for is the page as a visitor gets it', () => {
        expect(ask('')).toEqual({ ...NO_QA });
        expect(ask(undefined)).toEqual({ ...NO_QA });
        expect(ask('?utm_source=somewhere')).toEqual({ ...NO_QA });
        expect(NO_QA.frozen).toBe(false);
        expect(NO_QA.fog).toBe(true);
    });

    test('a pose is a kind of titan, frozen at a distance', () => {
        expect(ask('?pose=walker&d=380')).toMatchObject({ pose: 'walker', distance: 380, look: null, frozen: true });
        expect(ask('?pose=apex&d=110&look=up')).toMatchObject({ pose: 'apex', distance: 110, look: 'up', frozen: true });
        expect(ask('?pose=brute&d=92.5').distance).toBe(92.5);
    });

    test('with no distance, or one that makes no sense, it stands where a titan emerges', () => {
        expect(ask('?pose=walker').distance).toBe(CONFIG.stages.emerged);
        // An empty ?d= is not a request to stand a titan on the gun.
        expect(ask('?pose=walker&d=').distance).toBe(CONFIG.stages.emerged);
        expect(ask('?pose=walker&d=near').distance).toBe(CONFIG.stages.emerged);
        expect(ask('?pose=walker&d=-50').distance).toBe(CONFIG.stages.emerged);
    });

    test('a distance is held between the gun\'s feet and the release point', () => {
        expect(ask('?pose=walker&d=5').distance).toBe(40);
        expect(ask('?pose=walker&d=99999').distance).toBe(CONFIG.stages.release);
    });

    test('a kind nobody defined is not a pose', () => {
        expect(ask('?pose=kraken&d=100')).toEqual({ ...NO_QA });
        expect(ask('?walk=kraken').walk).toBeNull();
        // Nor is a property every object has.
        expect(ask('?pose=constructor').pose).toBeNull();
        expect(ask('?stage=constructor').stage).toBeNull();
    });

    test('a stage is a walker held at that stage\'s distance, whatever else is asked', () => {
        for (const stage of ['lights', 'silhouette', 'emerged']) {
            expect(ask(`?stage=${stage}`)).toMatchObject({
                stage, pose: 'walker', distance: CONFIG.qa.stage[stage], frozen: true
            });
        }
        expect(ask('?stage=lights&d=50').distance).toBe(CONFIG.qa.stage.lights);
        expect(ask('?stage=emerged&pose=apex').pose).toBe('apex');
        expect(ask('?stage=dawn')).toEqual({ ...NO_QA });
    });

    test('each stage\'s distance really is inside that stage', async () => {
        const { stageAt } = await import('../www/titan/js/field.js');
        for (const [stage, distance] of Object.entries(CONFIG.qa.stage)) {
            expect([stage, stageAt(distance, CONFIG.stages)]).toEqual([stage, stage]);
        }
    });

    test('the loop\'s titan, the fog, and the readout', () => {
        expect(ask('?walk=strider')).toMatchObject({ walk: 'strider', frozen: false, pose: null });
        expect(ask('?fog=off').fog).toBe(false);
        expect(ask('?fog=on').fog).toBe(true);
        expect(ask('?stats').stats).toBe(true);
        expect(ask('?stats=1&fog=off&pose=walker&d=200&look=up')).toEqual({
            pose: 'walker', distance: 200, look: 'up', stage: null, walk: null, fog: false, stats: true, frozen: true,
            start: null, difficulty: null, card: null, end: null
        });
        expect(ask('?look=down').look).toBeNull();
    });

    test('a run started part way in, on a difficulty', () => {
        expect(ask('?t=75&difficulty=medium')).toMatchObject({ start: 75, difficulty: 'medium', frozen: false });
        expect(ask('?t=0').start).toBe(0);
        // Whole seconds, and never so many that a mistyped address stalls the page.
        expect(ask('?t=100000').start).toBeNull();
        expect(ask('?t=999').start).toBe(600);
        for (const bad of ['?t=', '?t=-5', '?t=1.5', '?t=soon', '?t=1e3']) expect([bad, ask(bad).start]).toEqual([bad, null]);
        for (const level of ['easy', 'medium', 'hard']) expect(ask(`?difficulty=${level}`).difficulty).toBe(level);
        for (const bad of ['?difficulty=', '?difficulty=Easy', '?difficulty=nightmare']) expect(ask(bad).difficulty).toBeNull();
    });

    test('a card held open, and the end card', () => {
        for (const card of ['briefing', 'pause', 'settings']) expect(ask(`?card=${card}`).card).toBe(card);
        for (const end of ['won', 'lost']) expect(ask(`?end=${end}`).end).toBe(end);
        // The end card is asked for by its own name, not as a card.
        expect(ask('?card=end').card).toBeNull();
        expect(ask('?end=drawn').end).toBeNull();
        expect(ask('')).toEqual(NO_QA);
    });
});

describe('the readout', () => {
    test('frames per second, and nothing divided by nothing', () => {
        expect(fpsOf(30, 0.5)).toBe(60);
        expect(fpsOf(30, 0)).toBe(0);
    });

    test('four lines: the rate, the pixels, the cost, and where the titan is', () => {
        const lines = statsLines({
            fps: 59.94, readout: { ratio: 1.5, ceiling: 2, frameMs: 16.68 },
            calls: 41, triangles: 23456, width: 400, height: 800, range: 379.6, stage: 'emerged'
        });
        expect(lines).toEqual([
            '59.9 fps · 16.7 ms',
            'ratio 1.50 of 2.00 · 600 x 1200 px',
            '41 draws · 23k tris',
            'titan 380 m · emerged'
        ]);
    });
});
