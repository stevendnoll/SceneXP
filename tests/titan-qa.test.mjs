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
const { isQaHost, qaOptions, strikeSpot, NO_QA, fpsOf, statsLines, opensElsewhere } = await import('../www/titan/js/qa.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { isLiving, createTitan } = await import('../www/titan/js/titans.js');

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
            start: null, difficulty: null, card: null, end: null, strike: null, weapon: null, shot: null,
            weather: null, flash: null, wheel: null, thin: false, ambient: null, fogOn: false, death: null, rise: null,
            zoom: null, yaw: null, sound: false, board: false, navy: false, bombers: false, depot: false, drop: false, farfight: null, intro: null, ending: null,
            entrance: null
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
        for (const level of ['easy', 'medium', 'hard', 'chaos']) expect(ask(`?difficulty=${level}`).difficulty).toBe(level);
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

describe('?strike: an air strike to look at (TASKS T3)', () => {
    test('on its own it is a strike called at once, and with a number the moment is held that long after the call', () => {
        expect(ask('').strike).toBeNull();
        expect(ask('?strike').strike).toEqual({ hold: null });
        expect(ask('?strike=').strike).toEqual({ hold: null });
        expect(ask('?strike=9.5').strike).toEqual({ hold: 9.5 });
        expect(ask('?strike=10').strike).toEqual({ hold: 10 });
        expect(ask('?strike=0').strike).toEqual({ hold: 0 });
        // To a tenth, and never so long that a mistyped address stalls the page.
        expect(ask('?strike=99').strike).toEqual({ hold: 20 });
        for (const bad of ['?strike=soon', '?strike=-3', '?strike=1.25', '?strike=1e2', '?strike=123']) {
            expect([bad, ask(bad).strike]).toEqual([bad, { hold: null }]);
        }
        // It goes with a start time and a difficulty.
        expect(ask('?strike=9&t=60&difficulty=hard')).toMatchObject({ strike: { hold: 9 }, start: 60, difficulty: 'hard' });
    });

    test('on an empty plain it is marked straight ahead, where the gun can reach', () => {
        const spot = strikeSpot([], CONFIG);
        expect(spot.yaw).toBe(0);
        expect(spot.x).toBeCloseTo(0, 12);
        expect(spot.z).toBe(-CONFIG.qa.strike.ahead);
        expect(spot.pitch).toBeCloseTo(-Math.atan2(CONFIG.seat.eyeHeight, CONFIG.qa.strike.ahead), 12);
        expect(spot.pitch).toBeGreaterThan(-CONFIG.seat.pitchDown);
    });

    test('IT IS LED: marked where the nearest titan will have walked to when the strike lands, so the strike finds it', () => {
        for (const level of ['easy', 'medium', 'hard']) {
            const sim = createSim(CONFIG, level);
            for (let i = 0; i < CONFIG.qa.strike.start * CONFIG.sim.hz; i++) sim.step({});
            const spot = strikeSpot(sim.state.titans.filter(isLiving), CONFIG);
            // The gun is put on the spot and the call made, as the page does.
            sim.step({ yaw: spot.yaw, pitch: spot.pitch, callAir: true });
            const marked = sim.state.radio.strike;
            expect(marked).not.toBeNull();
            expect(Math.hypot(marked.x - spot.x, marked.z - spot.z)).toBeLessThan(1);
            sim.drain();
            const events = [];
            for (let i = 0; i < CONFIG.radio.air.delay * CONFIG.sim.hz + 2; i++) {
                sim.step({ yaw: spot.yaw, pitch: spot.pitch });
                events.push(...sim.drain());
            }
            const landed = events.find((e) => e.type === 'strike-landed');
            expect([level, landed.hurt.length]).toEqual([level, 1]);
            // ON it, not somewhere within reach of it. A titan's body
            // hurries and slows over each footfall, so it is a little
            // either side of where a steady pace would have put it:
            // measured, two meters at most. (At another difficulty's pace
            // the mark is tens of meters out.)
            const struck = sim.state.titans.find((titan) => titan.id === landed.hurt[0]);
            const place = sim.placed(struck).place;
            expect(Math.hypot(place.x - marked.x, place.z - marked.z)).toBeLessThan(4);
        }
    });

    test('an apex five meters short of its spot is marked ON its spot, not ten seconds of walking past it', () => {
        const level = CONFIG.difficulty.medium;
        const apex = createTitan(1, { kind: 'apex', lane: 3 }, CONFIG, level, { risen: true });
        apex.walked = apex.lane.length - 5;
        apex.range = Math.hypot(apex.lane.to.x, apex.lane.to.z) + 5;
        const stand = Math.hypot(apex.lane.to.x, apex.lane.to.z);
        // Further out than the nearest the radio marks, so nothing else decides it.
        expect(stand).toBeGreaterThan(CONFIG.radio.air.nearest + 10);
        const spot = strikeSpot([apex], CONFIG);
        expect(Math.hypot(spot.x, spot.z)).toBeCloseTo(stand, 6);
        expect(spot.x).toBeCloseTo(apex.lane.to.x, 6);
        expect(spot.z).toBeCloseTo(apex.lane.to.z, 6);
    });

    test('the nearest of several is the one it is called on', () => {
        const level = CONFIG.difficulty.medium;
        const far = createTitan(1, { kind: 'walker', lane: 1 }, CONFIG, level, { risen: true });
        const near = createTitan(2, { kind: 'walker', lane: 5 }, CONFIG, level, { risen: true });
        far.walked = 200;
        far.range = 500;
        near.walked = 350;
        near.range = 360;
        const spot = strikeSpot([far, near], CONFIG);
        // Lane five runs off to the right, and lane one to the left.
        expect(spot.x).toBeGreaterThan(0);
        expect(spot.yaw).toBeGreaterThan(0);
        expect(strikeSpot([near, far], CONFIG)).toEqual(spot);
    });

    test('a titan does not walk past its own standing spot, and the mark is never nearer than the radio allows', () => {
        const sim = createSim(CONFIG, 'medium');
        // The first walker is nearly at the line by now: it climbed out
        // of the ground for seven and a half seconds, and has walked since.
        for (let i = 0; i < (74 + CONFIG.rise.seconds) * CONFIG.sim.hz; i++) sim.step({});
        const nearest = sim.state.titans.filter(isLiving).sort((a, b) => a.range - b.range)[0];
        const stand = Math.hypot(nearest.lane.to.x, nearest.lane.to.z);
        expect(nearest.range - stand).toBeLessThan(60);
        const spot = strikeSpot(sim.state.titans.filter(isLiving), CONFIG);
        expect(Math.hypot(spot.x, spot.z)).toBeGreaterThanOrEqual(Math.min(stand, CONFIG.radio.air.nearest) - 1e-9);
        expect(Math.hypot(spot.x, spot.z)).toBeGreaterThanOrEqual(CONFIG.radio.air.nearest - 1e-9);
        expect(spot.pitch).toBeGreaterThan(-CONFIG.seat.pitchDown);
    });
});

describe('?weapon: a pickup weapon to look at (TASKS T4)', () => {
    test('the rockets, the one weapon an icon gives, and nothing else', () => {
        expect(ask('').weapon).toBeNull();
        for (const weapon of Object.keys(CONFIG.weapons)) expect(ask(`?weapon=${weapon}`).weapon).toBe(weapon);
        for (const bad of ['?weapon', '?weapon=', '?weapon=mg', '?weapon=Rockets', '?weapon=cannon']) expect([bad, ask(bad).weapon]).toEqual([bad, null]);
        expect(ask('?weapon=rockets&t=90&difficulty=hard')).toMatchObject({ weapon: 'rockets', start: 90, difficulty: 'hard' });
        // The retired weapons are no longer anything to ask for.
        for (const gone of ['?weapon=flak', '?weapon=lance']) expect([gone, ask(gone).weapon]).toEqual([gone, null]);
    });

    test('with a shot, it is fired for that many seconds and the moment held: to a tenth, and no more than ten', () => {
        expect(ask('?weapon=rockets').shot).toBeNull();
        expect(ask('?weapon=rockets&shot=0.1').shot).toBe(0.1);
        expect(ask('?weapon=rockets&shot=2').shot).toBe(2);
        expect(ask('?weapon=rockets&shot=0').shot).toBe(0);
        expect(ask('?weapon=rockets&shot=10').shot).toBe(10);
        for (const bad of ['?weapon=rockets&shot=', '?weapon=rockets&shot=11', '?weapon=rockets&shot=1.25', '?weapon=rockets&shot=-1', '?weapon=rockets&shot=soon', '?weapon=rockets&shot=1e1']) {
            expect([bad, ask(bad).shot]).toEqual([bad, null]);
        }
        // A shot of nothing in particular is nothing.
        expect(ask('?shot=2').shot).toBeNull();
        expect(ask('?weapon=spoon&shot=2')).toMatchObject({ weapon: null, shot: null });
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

describe('the setting\'s addresses (TASKS E1)', () => {
    const ask = (search) => qaOptions(search, CONFIG);

    test('?weather= holds the storm at a point of its arc, 0 to 1, and anything else lets it run', () => {
        expect(ask('?weather=0').weather).toBe(0);
        expect(ask('?weather=0.8').weather).toBe(0.8);
        expect(ask('?weather=0.25').weather).toBe(0.25);
        expect(ask('?weather=1').weather).toBe(1);
        expect(ask('?weather=1.0').weather).toBe(1);
        for (const bad of ['', '2', '1.5', '-0.2', 'storm', '0.123', '.5', '1.01']) {
            expect([bad, ask(`?weather=${bad}`).weather]).toEqual([bad, null]);
        }
        expect(ask('').weather).toBeNull();
        expect(ask('?pose=walker').weather).toBeNull();
    });

    test('?flash holds a stroke at its brightest, and ?flash=0.15 that many seconds in, under a second', () => {
        expect(ask('?flash').flash).toBe(CONFIG.qa.flash);
        expect(ask('?flash=').flash).toBe(CONFIG.qa.flash);
        expect(ask('?flash=0.15').flash).toBe(0.15);
        expect(ask('?flash=0').flash).toBe(0);
        expect(ask('?flash=0.3').flash).toBe(0.3);
        // Anything it cannot read is the config's own moment, not a broken page.
        for (const odd of ['2', '1.5', 'now', '-1', '0.123']) expect([odd, ask(`?flash=${odd}`).flash]).toEqual([odd, CONFIG.qa.flash]);
        expect(ask('').flash).toBeNull();
        expect(ask('?weather=1').flash).toBeNull();
    });

    test('A HELD FLASH IS SEEN IN THE STORM, unless the address says what the weather is', () => {
        expect(ask('?flash').weather).toBe(1);
        expect(ask('?flash=0.2').weather).toBe(1);
        expect(ask('?flash&weather=0.5').weather).toBe(0.5);
        expect(ask('?flash&weather=0').weather).toBe(0);
        // A weather it cannot read is the storm, not the run's own.
        expect(ask('?flash&weather=dark').weather).toBe(1);
    });

    test('?wheel= stands the wheel at the other of its two places, and nowhere else', () => {
        expect(ask('?wheel=near').wheel).toBe('near');
        expect(ask('?wheel=far').wheel).toBe('far');
        for (const bad of ['', 'middle', 'FAR', '1']) expect([bad, ask(`?wheel=${bad}`).wheel]).toEqual([bad, null]);
        expect(Object.keys(CONFIG.city.wheel.sites).sort()).toEqual(['far', 'near']);
    });

    test('THE FOG IS ASKED FOR BY NAME NOW THAT IT SHIPS OFF: ?fog=on brings it back, and so does asking for it thin', () => {
        expect(ask('?fog=on').fogOn).toBe(true);
        expect(ask('?fog=thin').fogOn).toBe(true);
        expect(ask('?fog=off').fogOn).toBe(false);
        expect(ask('').fogOn).toBe(false);
        expect(ask('?fog=ON').fogOn).toBe(false);
        expect(ask('?fog=').fogOn).toBe(false);
        expect(NO_QA.fogOn).toBe(false);
        // The switch itself, which the page reads when no address says.
        expect(CONFIG.fog.on).toBe(false);
    });

    test('?fog=thin leaves the fog on and asks for it thinned, and nothing else does', () => {
        expect(ask('?fog=thin')).toMatchObject({ fog: true, thin: true });
        expect(ask('?fog=off')).toMatchObject({ fog: false, thin: false });
        expect(ask('?fog=on')).toMatchObject({ fog: true, thin: false });
        expect(ask('').thin).toBe(false);
        expect(ask('?fog=THIN').thin).toBe(false);
        // Further out than the bank in both distances, and inside the lens.
        expect(CONFIG.qa.thin.near).toBeGreaterThan(CONFIG.fog.near);
        expect(CONFIG.qa.thin.far).toBeGreaterThan(CONFIG.world.spit.shore * 2);
        expect(CONFIG.qa.thin.far).toBeLessThan(CONFIG.lens.far);
    });

    test('?ambient= asks for the background at one of its four strengths, and anything else is the device\'s own', () => {
        for (const name of ['off', 'low', 'mid', 'high']) expect(ask(`?ambient=${name}`).ambient).toBe(name);
        for (const bad of ['', 'loud', 'HIGH', '1', 'none']) expect([bad, ask(`?ambient=${bad}`).ambient]).toEqual([bad, null]);
        expect(ask('').ambient).toBeNull();
        // The very names the config gives a strength to.
        expect(Object.keys(CONFIG.ambient.strengths).sort()).toEqual(['high', 'low', 'mid', 'off']);
    });

    test('?death= watches a titan die one of three ways: a walker near enough to see, or the kind and distance asked for', () => {
        for (const how of ['head', 'knee', 'blast']) {
            expect(ask(`?death=${how}`)).toMatchObject({ death: how, pose: 'walker', distance: CONFIG.qa.death.range, frozen: true });
        }
        expect(ask('?death=blast&pose=apex')).toMatchObject({ death: 'blast', pose: 'apex', distance: CONFIG.qa.death.range });
        expect(ask('?death=head&pose=brute&d=320')).toMatchObject({ death: 'head', pose: 'brute', distance: 320 });
        for (const bad of ['', 'chest', 'HEAD', 'all']) expect([bad, ask(`?death=${bad}`).death]).toEqual([bad, null]);
        expect(ask('?pose=walker').death).toBeNull();
        // Each is a blow the rules know, and they are three different falls.
        expect(Object.keys(CONFIG.qa.death.blows).sort()).toEqual(['blast', 'head', 'knee']);
    });

    test('they sit beside every other address and change none of them', () => {
        const all = ask('?pose=apex&d=160&look=up&weather=0.6&wheel=far&flash=0.1&stats');
        expect(all).toMatchObject({ pose: 'apex', distance: 160, look: 'up', stats: true, weather: 0.6, wheel: 'far', flash: 0.1 });
        expect(NO_QA).toMatchObject({ weather: null, flash: null, wheel: null });
    });
});

describe('the sound\'s addresses (TASKS T8)', () => {
    test('?sound=on ticks the sound\'s boxes, and nothing else does', () => {
        expect(ask('?sound=on').sound).toBe(true);
        for (const bad of ['', '?sound', '?sound=1', '?sound=ON', '?sound=off', '?sound=yes']) {
            expect([bad, ask(bad).sound]).toEqual([bad, false]);
        }
        expect(NO_QA.sound).toBe(false);
    });

    test('?board puts the sound board up, with or without a value, beside any other address', () => {
        expect(ask('?board').board).toBe(true);
        expect(ask('?board=1').board).toBe(true);
        expect(ask('?boards').board).toBe(false);
        expect(ask('?board&sound=on&pose=walker&d=300')).toMatchObject({ board: true, sound: true, pose: 'walker', distance: 300 });
        expect(NO_QA.board).toBe(false);
    });
});

describe('the warship\'s and the bombers\' addresses (2026-11-25)', () => {
    test('?navy and ?bombers, with or without a value, beside any other address, and neither by default', () => {
        expect(ask('?navy')).toMatchObject({ navy: true, bombers: false });
        expect(ask('?bombers=1&navy&yaw=40')).toMatchObject({ navy: true, bombers: true, yaw: 40 * Math.PI / 180 });
        expect(ask('?navys')).toMatchObject({ navy: false });
        expect(NO_QA).toMatchObject({ navy: false, bombers: false });
    });

    test('?farfight starts the other fight at once, ?farfight=60 that many seconds into its bout, and it keeps its own clock by default', () => {
        expect(ask('?farfight')).toMatchObject({ farfight: 0 });
        expect(ask('?farfight=60&navy')).toMatchObject({ farfight: 60, navy: true });
        expect(ask('?farfight=999')).toMatchObject({ farfight: 999 });
        // Not a number it can use: at once.
        expect(ask('?farfight=1000')).toMatchObject({ farfight: 0 });
        expect(ask('?farfight=-5')).toMatchObject({ farfight: 0 });
        expect(ask('?navy')).toMatchObject({ farfight: null });
        expect(NO_QA).toMatchObject({ farfight: null });
    });
});

describe('the opening\'s addresses (TASKS T9a)', () => {
    test('?intro=6 holds it at that moment (to a tenth, up to its end), ?intro plays it, ?intro=off skips it, and none says nothing', () => {
        expect(ask('?intro=6')).toMatchObject({ intro: { hold: 6 } });
        expect(ask('?intro=9.5&yaw=-30')).toMatchObject({ intro: { hold: 9.5 }, yaw: -30 * Math.PI / 180 });
        expect(ask('?intro=99')).toMatchObject({ intro: { hold: CONFIG.intro.length } });
        expect(ask('?intro')).toMatchObject({ intro: { hold: null } });
        // Not a moment it can use: played from the start.
        for (const raw of ['-2', '6.25', 'soon', '']) expect([raw, ask(`?intro=${raw}`).intro]).toEqual([raw, { hold: null }]);
        expect(ask('?intro=off')).toMatchObject({ intro: false });
        expect(ask('?navy')).toMatchObject({ intro: null });
        expect(NO_QA).toMatchObject({ intro: null });
    });

    test('AN ADDRESS THAT OPENS ON SOMETHING ELSE, OR HOLDS THE SETTING TO BE LOOKED AT, SKIPS IT; the readout, the sound and the difficulty do not', () => {
        for (const search of ['', '?stats', '?sound=on', '?board', '?difficulty=hard', '?intro=6', '?intro']) {
            expect([search, opensElsewhere(ask(search))]).toEqual([search, false]);
        }
        for (const search of ['?pose=walker', '?stage=lights', '?walk=apex', '?t=75', '?card=pause', '?end=won', '?strike', '?weapon=rockets',
            '?weather=0.5', '?flash', '?wheel=far', '?ambient=high', '?death=head', '?rise=apex', '?zoom=2', '?yaw=-30', '?farfight',
            '?navy', '?bombers', '?fog=on', '?fog=thin', '?fog=off']) {
            expect([search, opensElsewhere(ask(search))]).toEqual([search, true]);
        }
        expect(opensElsewhere(NO_QA)).toBe(false);
    });
});

describe('the endings\' addresses (TASKS T9b, T9c)', () => {
    test('?ending=won and ?ending=lost play that ending, &at=6 holds it (to a tenth), and nothing else is an ending', () => {
        expect(ask('?ending=won')).toMatchObject({ ending: { kind: 'won', hold: null } });
        expect(ask('?ending=won&at=6.5')).toMatchObject({ ending: { kind: 'won', hold: 6.5 } });
        for (const raw of ['-2', '6.25', 'soon']) expect([raw, ask(`?ending=won&at=${raw}`).ending]).toEqual([raw, { kind: 'won', hold: null, felled: null, range: null }]);
        expect(ask('?ending=lost')).toMatchObject({ ending: { kind: 'lost', hold: null, felled: null, range: null } });
        expect(ask('?ending=lost&at=3')).toMatchObject({ ending: { kind: 'lost', hold: 3 } });
        for (const kind of ['draw', '', 'LOST']) expect([kind, ask(`?ending=${kind}`).ending]).toEqual([kind, null]);
        expect(ask('?at=6').ending).toBeNull();
        expect(NO_QA.ending).toBeNull();
        // And it opens on something else, so it skips the opening.
        expect(opensElsewhere(ask('?ending=won'))).toBe(true);
        expect(opensElsewhere(ask('?ending=lost'))).toBe(true);
    });

    test('A LOSS\'S &felled=N says how many titans it fells on the way, a whole number to 99; a win has none', () => {
        expect(ask('?ending=lost&felled=0').ending.felled).toBe(0);
        expect(ask('?ending=lost&felled=12').ending.felled).toBe(12);
        for (const raw of ['-1', '2.5', '100', 'many', '']) expect([raw, ask(`?ending=lost&felled=${raw}`).ending.felled]).toEqual([raw, null]);
        expect(ask('?ending=won&felled=3').ending.felled).toBeNull();
    });

    test('?entrance is a run of the Apex alone (TASKS T9d), and it opens on that, not on the opening', () => {
        expect(ask('?entrance').entrance).toBe(true);
        expect(ask('?entrance=1').entrance).toBe(true);
        expect(ask('').entrance).toBeNull();
        expect(opensElsewhere(ask('?entrance'))).toBe(true);
    });

    test('A LOSS\'S &range=N says how far out the nearest titan is when the line falls, 100 to 699 meters; a win has none', () => {
        expect(ask('?ending=lost&range=500').ending.range).toBe(500);
        expect(ask('?ending=lost&range=100').ending.range).toBe(100);
        expect(ask('?ending=lost&range=699').ending.range).toBe(699);
        for (const raw of ['99', '700', '450.5', '-300', 'far', '']) expect([raw, ask(`?ending=lost&range=${raw}`).ending.range]).toEqual([raw, null]);
        expect(ask('?ending=won&range=400').ending.range).toBeNull();
    });
});
