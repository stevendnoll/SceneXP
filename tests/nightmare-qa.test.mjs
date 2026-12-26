// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The addresses a look is checked at, and how a frame is staged
 * (www/nightmare/js/qa.js).
 *
 * Two promises. A visitor never finds an address that shows the figures
 * standing in the open: only a page served from this machine or the house
 * network listens. And a proof frame proves what it is named for, in the
 * woods as they are seeded today: the figure at 30 meters really is held by
 * the beam, the one at the fire's edge really is at the edge, and nobody is
 * standing inside a tree.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const Q = await import('../www/nightmare/js/qa.js');
const L = await import('../www/nightmare/js/light.js');
const W = await import('../www/nightmare/js/woods.js');
const { leanFor, posesAt } = await import('../www/nightmare/js/watchers.js');

const DEG = Math.PI / 180;
const woods = W.buildWoods(C.woods, C.camp);
const frameOf = (name) => C.qa.proof.find((frame) => frame.name === name);
const staged = (name, overrides) => Q.stageProof(frameOf(name), woods, C, overrides);

describe('who may ask', () => {
    test('this machine and the house network, and nobody else', () => {
        for (const hostname of ['localhost', '127.0.0.1', '[::1]', '', 'steves-mac.local', '192.168.1.20', '10.0.0.7', '172.16.4.4', '172.31.255.1']) {
            expect(Q.isQaHost({ hostname })).toBe(true);
        }
        for (const hostname of ['www.scenexp.com', 'scenexp.com', '172.32.0.1', '172.15.0.1', '11.0.0.1', '192.169.1.1', '8.8.8.8', 'localhost.evil.com', 'local']) {
            expect(Q.isQaHost({ hostname })).toBe(false);
        }
        expect(Q.isQaHost(null)).toBe(false);
    });
});

describe('the whole night\'s addresses (TASKS N4)', () => {
    test('a night by its name, and only one there is', () => {
        for (const level of ['easy', 'medium', 'hard']) expect(Q.qaOptions(`?level=${level}`, C).level).toBe(level);
        for (const bad of ['', 'Easy', 'nightmare', 'toString', 'constructor', '__proto__']) {
            expect(Q.qaOptions(`?level=${bad}`, C).level).toBe(null);
        }
    });

    test('an hour of the night, as a visitor would write it, in minutes after the midnight before', () => {
        const K = C.arc.clock;
        expect(Q.clockOf('10', K)).toBe(22 * 60);
        expect(Q.clockOf('11:30', K)).toBe(23 * 60 + 30);
        expect(Q.clockOf('12:05', K)).toBe(24 * 60 + 5);
        expect(Q.clockOf('3:10', K)).toBe(27 * 60 + 10);
        expect(Q.clockOf('5:59', K)).toBe(29 * 60 + 59);
        expect(Q.qaOptions('?clock=5:40', C).clock).toBe(29 * 60 + 40);
        // The night has no six, seven, eight or nine in it, and morning
        // itself is not an hour to begin at.
        for (const bad of ['6', '6:00', '9:30', '0:10', '13', '3:60', '3:1', 'late', '', null, '3:10pm', '-3']) {
            expect(`${bad}: ${Q.clockOf(bad, K)}`).toBe(`${bad}: null`);
        }
        expect(Q.qaOptions('?clock=7', C).clock).toBe(null);
    });
});

describe('what an address asks for', () => {
    test('nothing asked for is the page as a visitor gets it', () => {
        expect(Q.qaOptions('', C)).toEqual(Q.NO_QA);
        expect(Q.qaOptions('?utm_source=x&proof=&yaw=abc&fuel=lots', C)).toEqual(Q.NO_QA);
        expect(Q.NO_QA).toEqual({
            proof: null, figure: null, walk: true, lanterns: 0, opening: true, trip: null, yaw: null, pitch: null, fuel: null, brightness: null,
            torch: true, fill: true, shadows: true, stats: false, board: false, listen: null, seed: null, lesson: true,
            level: null, clock: null,
            // Everything a visitor can do about them is on, and no ending
            // is a minute away.
            play: {
                stare: true, kinds: true, brands: true, tremor: true, hand: true, flares: true, storm: true,
                calls: true, alarms: true, heart: true, shine: true, lean: true, lull: true,
                // The fright (2026-12-20).
                falter: true, rush: true, grabs: true, strain: true, pieces: true,
                // How they are found (2026-12-23).
                makes: true, point: true, crawl: true, climb: true, lurch: true
            },
            ending: null, hold: false, act: null, flare: false, flash: false,
            // And no one piece of it is the whole night.
            scare: null,
            // The whole of the landscape (2026-12-22).
            scenery: { moon: true, clouds: true, shrubs: true, leaves: true },
            // And the visitor's own arm (2026-12-23).
            arm: null
        });
        expect(Object.isFrozen(Q.NO_QA)).toBe(true);
        expect(Object.isFrozen(Q.NO_QA.play)).toBe(true);
        expect(Object.isFrozen(Q.NO_QA.scenery)).toBe(true);
    });

    test('a proof frame by its number, and only a number there is a frame for', () => {
        expect(Q.qaOptions('?proof=1', C).proof).toBe(0);
        expect(Q.qaOptions(`?proof=${C.qa.proof.length}`, C).proof).toBe(C.qa.proof.length - 1);
        for (const bad of ['0', '-1', '2.5', String(C.qa.proof.length + 1), 'two']) {
            expect(Q.qaOptions(`?proof=${bad}`, C).proof).toBe(null);
        }
    });

    test('one of the three figures to choose between, by its number (2026-12-24)', () => {
        expect([1, 2, 3].map((n) => Q.qaOptions(`?figure=${n}`, C).figure)).toEqual([0, 1, 2]);
        for (const bad of ['0', '4', '1.5', 'two', '']) expect(Q.qaOptions(`?figure=${bad}`, C).figure).toBe(null);
    });

    test('THE WALK, unless the game before it is asked for, or a frame staged in its camp (2026-12-24)', () => {
        for (const search of ['', '?walk', '?board', '?stats&seed=4']) expect(Q.qaOptions(search, C).walk).toBe(true);
        for (const search of ['?seated', '?seated&board', '?proof=2', '?figure=1']) expect(Q.qaOptions(search, C).walk).toBe(false);
        // And how many lanterns to begin with, of the five.
        expect(Q.qaOptions('?lanterns=3', C)).toMatchObject({ walk: true, lanterns: 3 });
        // And whether it begins with her.
        expect(Q.qaOptions('?opening=off', C)).toMatchObject({ walk: true, opening: false });
        expect(Q.qaOptions('?opening', C).opening).toBe(true);
        // And the walk that was the same every time, to compare with.
        expect(Q.qaOptions('?trip=first', C).trip).toBe('first');
        expect(Q.qaOptions('?trip=2', C).trip).toBe(null);
        for (const bad of ['0', '6', '-1', '2.5', 'two', '']) expect(Q.qaOptions(`?lanterns=${bad}`, C).lanterns).toBe(0);
    });

    test('the view, the fire and the switches', () => {
        const asked = Q.qaOptions('?proof=2&yaw=-75&pitch=12&fuel=0.3&torch=off&fill=off&shadows=off&brightness=1.5&stats&board&listen=headphones&seed=47&lesson=off', C);
        expect(asked).toEqual({
            proof: 1, figure: null, walk: false, lanterns: 0, opening: true, trip: null, yaw: -75, pitch: 12, fuel: 0.3, brightness: 1.5, torch: false, fill: false, shadows: false,
            stats: true, board: true, listen: 'headphones', seed: 47, lesson: false, level: null, clock: null,
            play: Q.NO_QA.play, ending: null, hold: false, act: null, flare: false, flash: false, scare: null,
            scenery: Q.NO_QA.scenery, arm: null
        });
        // A seed is a whole number, and the lesson is on unless turned off.
        expect(Q.qaOptions('?seed=4.5', C).seed).toBe(null);
        expect(Q.qaOptions('?seed=-3', C).seed).toBe(null);
        expect(Q.qaOptions('?seed=0', C).seed).toBe(0);
        expect(Q.qaOptions('?lesson=on', C).lesson).toBe(true);
        // A way to listen is headphones or speakers. Anything else is no
        // choice at all, and no sound.
        expect(Q.qaOptions('?listen=speakers', C).listen).toBe('speakers');
        expect(Q.qaOptions('?listen=loud', C).listen).toBe(null);
        expect(Q.qaOptions('?listen=none', C).listen).toBe(null);
        // Only "off" turns a thing off, and the runner-up figure has no
        // address: the look was approved with the carving in it.
        expect(Q.qaOptions('?torch=on&fill=1&shadows=yes&figure=mannequin', C)).toEqual(Q.NO_QA);
        expect(Q.qaOptions('?stats=1', C).stats).toBe(true);
    });

    test('A NIGHT WITH AND WITHOUT EACH THING A VISITOR CAN DO: one address apiece, and one for all of them', () => {
        // Steve compares a night with a thing against a night without it.
        expect(Q.PLAY).toEqual([
            'stare', 'kinds', 'brands', 'tremor', 'hand', 'flares', 'storm', 'calls', 'alarms', 'heart', 'shine', 'lean', 'lull',
            'falter', 'rush', 'grabs', 'strain', 'pieces', 'makes', 'point', 'crawl', 'climb', 'lurch'
        ]);
        expect(Q.PLAY.slice().sort()).toEqual(Object.keys(C.play).sort());
        for (const name of Q.PLAY) {
            const asked = Q.qaOptions(`?${name}=off`, C).play;
            for (const other of Q.PLAY) expect(`${name} off, ${other}: ${asked[other]}`).toBe(`${name} off, ${other}: ${other !== name}`);
            // Only "off" is off.
            expect(Q.qaOptions(`?${name}=no`, C).play[name]).toBe(true);
            expect(Q.qaOptions(`?${name}`, C).play[name]).toBe(true);
        }
        expect(Q.qaOptions('?play=off', C).play).toEqual({
            stare: false, kinds: false, brands: false, tremor: false, hand: false, flares: false, storm: false,
            calls: false, alarms: false, heart: false, shine: false, lean: false, lull: false,
            falter: false, rush: false, grabs: false, strain: false, pieces: false,
            makes: false, point: false, crawl: false, climb: false, lurch: false
        });
        expect(Q.qaOptions('?stare=off&hand=off', C).play).toEqual({ ...C.play, stare: false, hand: false });
    });

    test('THE PLACE WITH AND WITHOUT EACH PART OF ITS LANDSCAPE: one address apiece, and one for all of them', () => {
        expect(Q.SCENERY.slice().sort()).toEqual(Object.keys(C.scenery).sort());
        // No name is both a thing a visitor can do and a part of the view.
        for (const name of Q.SCENERY) expect(Q.PLAY).not.toContain(name);
        for (const name of Q.SCENERY) {
            const asked = Q.qaOptions(`?${name}=off`, C);
            expect(asked.scenery).toEqual({ ...Q.NO_QA.scenery, [name]: false });
            expect(asked.play).toEqual(Q.NO_QA.play);
            expect(Q.qaOptions(`?${name}=no`, C).scenery[name]).toBe(true);
            // And the config has it as the address does, with the rest.
            const config = Q.playFor(C, asked);
            expect(config.scenery).toEqual({ ...C.scenery, [name]: false });
            expect(config.play).toEqual(C.play);
        }
        expect(Object.values(Q.playFor(C, Q.qaOptions('?scenery=off', C)).scenery)).toEqual([false, false, false, false]);
        // What the config has off stays off, and it is not written on.
        const clear = { ...C, scenery: { ...C.scenery, clouds: false } };
        expect(Q.playFor(clear, Q.NO_QA).scenery).toEqual({ ...C.scenery, clouds: false });
        expect(Q.playFor(C, null).scenery).toEqual(C.scenery);
        expect(C.scenery.moon).toBe(true);
    });

    test('WHICH ARM PUTS THE LOG ON (2026-12-23): the visitor\'s own unless the address asks for the scene\'s, or for a side', () => {
        expect(Q.NO_QA.arm).toBeNull();
        expect(Q.qaOptions('', C).arm).toBeNull();
        expect(Q.ARMS).toEqual(['own', 'left', 'right']);
        for (const arm of Q.ARMS) expect(Q.qaOptions(`?arm=${arm}`, C).arm).toBe(arm);
        for (const odd of ['both', 'RIGHT', '', 'off', '1']) expect(Q.qaOptions(`?arm=${odd}`, C).arm).toBeNull();
        // It is the arm's and nothing else's: `?hand=off` is still no hand.
        expect(Q.qaOptions('?arm=right', C).play).toEqual(Q.NO_QA.play);
        expect(Q.qaOptions('?hand=off', C).arm).toBeNull();
        expect(Q.qaOptions('?hand=off', C).play.hand).toBe(false);
    });

    test('ONE PIECE OF THE FRIGHT, BY ITSELF AND SOON (?scare=): a night that is that piece, with no lesson in the way', () => {
        // (And, 2026-12-20's evening, the three an hour can bring.)
        expect(Q.SCARES).toEqual(['falter', 'blackout', 'silence', 'lure', 'pack', 'twins', 'gutter', 'grab']);
        for (const name of Q.SCARES) {
            const asked = Q.qaOptions(`?scare=${name}`, C);
            expect(asked.scare).toBe(name);
            expect(asked.lesson).toBe(false);
            // Everything else is as a visitor has it.
            expect(asked.play).toEqual(Q.NO_QA.play);
        }
        // A GRAB is asked for with no fire, so the first of them walks in.
        expect(Q.qaOptions('?scare=grab', C).fuel).toBe(0);
        expect(Q.qaOptions('?scare=blackout', C).fuel).toBe(null);
        // A fire asked for by name is the fire it gets.
        expect(Q.qaOptions('?scare=lure&fuel=0.4', C).fuel).toBe(0.4);
        // And a thing that is no piece is nothing.
        expect(Q.qaOptions('?scare=clown', C)).toEqual(Q.NO_QA);
        expect(Q.qaOptions('?scare', C)).toEqual(Q.NO_QA);
    });

    test('AN ENDING CAN BE HELD, to be looked at, and only an ending can', () => {
        expect(Q.qaOptions('?ending=won&hold', C)).toMatchObject({ ending: 'won', hold: true });
        expect(Q.qaOptions('?ending=lost&hold', C)).toMatchObject({ ending: 'lost', hold: true });
        expect(Q.qaOptions('?ending=lost', C).hold).toBe(false);
        expect(Q.qaOptions('?hold', C)).toEqual(Q.NO_QA);
        expect(Q.qaOptions('?ending=later&hold', C)).toEqual(Q.NO_QA);
    });

    test('THE STORM\'S OWN ADDRESSES: an act to begin in, and a light held over the night', () => {
        for (const act of [1, 2, 3]) expect(Q.qaOptions(`?act=${act}`, C).act).toBe(act);
        for (const bad of ['0', '4', '2.5', '-1', 'two', '']) expect(Q.qaOptions(`?act=${bad}`, C).act).toBe(null);
        expect(Q.qaOptions('?flare', C)).toMatchObject({ flare: true, flash: false });
        expect(Q.qaOptions('?flash', C)).toMatchObject({ flare: false, flash: true });
        // A night with no flares in it is another thing altogether.
        expect(Q.qaOptions('?flares=off', C)).toMatchObject({ flare: false, play: { flares: false } });
    });

    test('and the config as that address has it: the same but for its switches, and never more than the config has on', () => {
        const all = Q.playFor(C, Q.NO_QA);
        expect(all.play).toEqual(C.play);
        expect(all.watch).toBe(C.watch);
        const some = Q.playFor(C, Q.qaOptions('?brands=off&tremor=off', C));
        expect(some.play).toEqual({ ...C.play, brands: false, tremor: false });
        // The config itself is not written on.
        expect(C.play.brands).toBe(true);
        // A thing the config has off stays off, whatever is asked.
        const shut = { ...C, play: { ...C.play, stare: false } };
        expect(Q.playFor(shut, Q.NO_QA).play.stare).toBe(false);
        // And no address at all is everything as the config has it.
        expect(Q.playFor(C, null).play).toEqual(C.play);
        expect(Q.playFor(C, {}).play).toEqual(C.play);
    });

    test('AN ENDING, A MINUTE AWAY: the morning from 5:40 with a fed fire, the loss from 3:10 with none', () => {
        const K = C.arc.clock;
        const won = Q.qaOptions('?ending=won', C);
        expect(won).toMatchObject({ ending: 'won', clock: 29 * 60 + 40, fuel: 1, lesson: false });
        const lost = Q.qaOptions('?ending=lost', C);
        expect(lost).toMatchObject({ ending: 'lost', clock: 27 * 60 + 10, fuel: 0, lesson: false });
        for (const asked of [won, lost]) {
            expect(asked.clock).toBeGreaterThan(K.from);
            expect(asked.clock).toBeLessThan(K.to);
        }
        // A fire asked for by its own address is the fire the morning has,
        // and a lost night's fire is out whatever is asked.
        expect(Q.qaOptions('?ending=won&fuel=0.4', C).fuel).toBe(0.4);
        expect(Q.qaOptions('?ending=lost&fuel=0.9', C).fuel).toBe(0);
        // The ending's hour wins over one asked for beside it.
        expect(Q.qaOptions('?ending=won&clock=11', C).clock).toBe(29 * 60 + 40);
        for (const bad of ['', 'draw', 'WON', 'toString']) {
            expect(Q.qaOptions(`?ending=${bad}`, C)).toEqual(Q.NO_QA);
        }
    });

    test('a view or a fire past its limits is held to them', () => {
        expect(Q.qaOptions('?pitch=89', C).pitch).toBeCloseTo(C.seat.pitchUp / DEG, 9);
        expect(Q.qaOptions('?pitch=-89', C).pitch).toBeCloseTo(-C.seat.pitchDown / DEG, 9);
        expect(Q.qaOptions('?yaw=9999', C).yaw).toBe(360);
        expect(Q.qaOptions('?fuel=7', C).fuel).toBe(1);
        expect(Q.qaOptions('?fuel=-1', C).fuel).toBe(0);
        expect(Q.qaOptions('?fuel=0', C).fuel).toBe(0);
        expect(Q.qaOptions('?brightness=99', C).brightness).toBe(C.night.brightness.most);
        expect(Q.qaOptions('?brightness=0', C).brightness).toBe(C.night.brightness.least);
        expect(Q.qaOptions('?brightness=bright', C).brightness).toBe(null);
    });

    test('the readout: the frame rate and the slowest frame, the resolution, what was drawn and how', () => {
        expect(Q.fpsOf(30, 0.5)).toBe(60);
        expect(Q.fpsOf(30, 0)).toBe(0);
        const lines = Q.statsLines({
            fps: 58.84, worstMs: 31.26, readout: { ratio: 1.5, ceiling: 2 }, calls: 41, triangles: 38600,
            width: 390, height: 844, shadows: true, mobile: true, motes: 17
        });
        expect(lines).toEqual([
            '58.8 fps · worst 31.3 ms',
            'ratio 1.50 of 2.00 · 585 x 1266 px',
            '41 draws · 39k tris · 17 motes lit',
            'shadows on · phone'
        ]);
        expect(Q.statsLines({
            fps: 60, worstMs: 16.7, readout: { ratio: 2, ceiling: 2 }, calls: 30, triangles: 400,
            width: 1280, height: 720, shadows: false, mobile: false, motes: 0
        })[3]).toBe('shadows off · desktop');
    });
});

describe('standing in the open', () => {
    const bare = { clearing: 11, trunks: [], tent: null };

    test('with nothing about, anywhere is in the open and no turn is needed', () => {
        expect(Q.inTheOpen(0.3, 20, bare, C)).toBe(true);
        expect(Q.clearTurn(0.3, 20, bare, C)).toBe(0);
        expect(Q.clearTurn(0.3, 20, bare, C, { yaw: 0.3, pitch: 0 })).toBe(0);
    });

    test('a trunk on the spot, or on the line to it, moves the figure the least it takes', () => {
        const onIt = { ...bare, trunks: [{ ...W.pointAt(0, 20), radius: 0.3 }] };
        expect(Q.inTheOpen(0, 20, onIt, C)).toBe(false);
        const turn = Q.clearTurn(0, 20, onIt, C);
        expect(turn).not.toBe(0);
        expect(Math.abs(turn)).toBeLessThanOrEqual(3 * DEG);
        expect(Q.inTheOpen(turn, 20, onIt, C)).toBe(true);
        // A trunk half way along the line of sight hides it as well.
        const between = { ...bare, trunks: [{ ...W.pointAt(0, 10), radius: 0.3 }] };
        expect(Q.inTheOpen(0, 20, between, C)).toBe(false);
        expect(Q.inTheOpen(Q.clearTurn(0, 20, between, C), 20, between, C)).toBe(true);
    });

    test('with a view, the flashlight has to see all of it too', () => {
        // A thin trunk on the hand's line to one shoulder: the eye sees the
        // head, and the beam does not reach the whole figure.
        const view = { yaw: 0, pitch: 0 };
        const spot = W.pointAt(0, 14);
        const shoulder = L.figurePoints(spot, C)[1];
        const hand = L.torchPlace(0, 0, C);
        const trunk = { x: hand.x + (shoulder.x - hand.x) * 0.5, z: hand.z + (shoulder.z - hand.z) * 0.5, radius: 0.04 };
        const one = { ...bare, trunks: [trunk] };
        expect(Q.inTheOpen(0, 14, one, C)).toBe(true);
        expect(Q.inTheOpen(0, 14, one, C, view)).toBe(false);
    });

    test('a spot with no way out within the search is left where it was', () => {
        // A wall of trunks right across the front.
        const trunks = [];
        for (let b = -30; b <= 30; b += 0.5) trunks.push({ ...W.pointAt(b * DEG, 12), radius: 0.4 });
        expect(Q.clearTurn(0, 20, { ...bare, trunks }, C)).toBe(0);
        expect(Q.SEARCH.most).toBeLessThan(30);
    });
});

describe('the proof\'s frames, in the woods as they are', () => {
    test('there is a frame for each thing the look proof asks (PRD 18)', () => {
        expect(C.qa.proof.map((frame) => frame.name)).toEqual(['thirty', 'edge', 'near', 'glimpse', 'ring', 'flash', 'eyes', 'lean', 'caught', 'tree', 'crawl']);
        expect(C.qa.home.figures).toEqual([]);
    });

    test('nobody stands in a tree or under the tent, and everybody can be seen', () => {
        const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
        for (const frame of [...C.qa.proof, C.qa.home]) {
            const shot = Q.stageProof(frame, woods, C);
            // (The one behind a trunk goes where there is a trunk for it,
            // and so does the one up a trunk.)
            if (frame.behind || frame.perch) continue;
            expect(shot.figures).toHaveLength(frame.figures.length);
            shot.figures.forEach((figure, i) => {
                expect(W.standable(figure.x, figure.z, woods)).toBe(true);
                expect(W.blocked(eye, L.figurePoints(figure, C)[0], woods)).toBe(false);
                // Where the frame put it, within the search.
                expect(figure.range).toBe(frame.figures[i].range);
                expect(Math.hypot(figure.x, figure.z)).toBeCloseTo(figure.range, 9);
                expect(Math.abs(figure.bearing - frame.figures[i].bearing * DEG)).toBeLessThanOrEqual(Q.SEARCH.most * DEG + 1e-9);
                expect(figure.pose).toBe(frame.figures[i].pose);
            });
            // Each is cut its own way.
            expect(new Set(shot.figures.map((figure) => figure.seed)).size).toBe(shot.figures.length);
            // AND EACH IS AS A NIGHT WOULD HAVE IT AT THAT DISTANCE
            // (`watch.poses`, 2026-12-19): close in it is down at the
            // visitor's height (`reachAs`, 2026-12-23) or reaching, where
            // squatting would have put it in the light, and otherwise it is
            // one of the poses of its band, or looking round a trunk. A frame
            // staged otherwise is a look no visitor is ever shown.
            // (From 2026-12-23 a band is also the one it has once it has
            // faced the seat, and it may be pointing or on all fours where
            // a night would have it so.)
            const within = (band, range) => range >= band[0] && range < band[1];
            for (const figure of frame.figures) {
                const allowed = figure.range < C.watch.reachWithin ? [...C.watch.reachAs, 'reach'] : [
                    ...posesAt(figure.range, C.watch), ...posesAt(figure.range, C.watch, true), 'lean', 'leanRight',
                    ...(within(C.watch.point.band, figure.range) ? ['point', 'pointRight'] : []),
                    ...(within(C.watch.crawl.band, figure.range) ? C.watch.crawl.as : [])
                ];
                expect(`${frame.name} at ${figure.range} m: ${figure.pose} ${allowed.includes(figure.pose)}`).toBe(`${frame.name} at ${figure.range} m: ${figure.pose} true`);
                // And it is a carving there is, at a size it says.
                if (figure.make) expect(C.figure.makes).toContain(figure.make);
            }
            shot.figures.forEach((figure, i) => {
                expect(figure.make).toBe(frame.figures[i].make);
                expect(figure.size).toBe(frame.figures[i].size);
            });
        }
    });

    test('ONE UP A TREE (2026-12-23): on the seat\'s side of a trunk near where the frame points, as a night would have it, with the view raised to it and the light on it', () => {
        const frame = C.qa.proof.find((one) => one.name === 'tree');
        const shot = Q.stageProof(frame, woods, C);
        expect(shot.figures).toHaveLength(1);
        const [one] = shot.figures;
        const B = C.watch.climb;
        expect(one).toMatchObject({ pose: B.pose, up: B.up, size: frame.perch.size, make: 'whole' });
        // On a trunk: the nearest is an arm's length behind it, on the line
        // from the seat.
        const trunk = woods.trunks.slice().sort((a, b) => Math.hypot(a.x - one.x, a.z - one.z) - Math.hypot(b.x - one.x, b.z - one.z))[0];
        const gap = Math.hypot(trunk.x - one.x, trunk.z - one.z);
        expect(gap).toBeCloseTo(trunk.radius + B.off * one.size, 6);
        expect(Math.hypot(trunk.x, trunk.z)).toBeGreaterThan(Math.hypot(one.x, one.z));
        expect(W.bearingOf(trunk.x, trunk.z)).toBeCloseTo(W.bearingOf(one.x, one.z), 6);
        // As near the bearing asked for as these woods have a trunk in the
        // band a climber uses.
        const off = (bearing) => Math.abs(Math.atan2(Math.sin(bearing - frame.perch.bearing * DEG), Math.cos(bearing - frame.perch.bearing * DEG)));
        expect(off(one.bearing)).toBeLessThan(40 * DEG);
        expect(Math.hypot(one.x, one.z)).toBeGreaterThanOrEqual(B.band[0]);
        expect(Math.hypot(one.x, one.z)).toBeLessThan(B.band[1]);
        // The view is on it, raised, and the flashlight has all of it.
        expect(shot.yaw).toBeCloseTo(one.bearing, 9);
        expect(shot.pitch).toBeGreaterThan(5 * DEG);
        expect(L.held(L.figureLight(one, { ...shot, torch: true }, C, woods), C)).toBe(true);
        const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
        for (const point of L.figurePoints(one, C)) {
            expect(point.y).toBeGreaterThan(B.up);
            expect(W.blocked(eye, point, woods)).toBe(false);
        }
        // An address can still turn the view from it.
        expect(Q.stageProof(frame, woods, C, { ...Q.NO_QA, pitch: 1 }).pitch).toBeCloseTo(1 * DEG, 9);
        // And in woods with no trunk a climber could use, nobody is put up.
        expect(Q.upTrunk(frame.perch, { ...woods, trunks: [] }, C)).toBeNull();
        expect(Q.stageProof(frame, { ...woods, trunks: [] }, C).figures).toEqual([]);
        expect(Q.upTrunk(frame.perch, woods, { ...C, watch: { ...C.watch, climb: null } })).toBeNull();
    });

    test('ONE LOOKING ROUND A TRUNK: its body is behind it, its head is out, and the view is on it', () => {
        const eye = { x: 0, y: C.seat.eyeHeight, z: 0 };
        const frame = frameOf('lean');
        const shot = Q.stageProof(frame, woods, C);
        expect(shot.figures).toHaveLength(1);
        const [figure] = shot.figures;
        expect(['lean', 'leanRight']).toContain(figure.pose);
        expect(figure.pose).toBe(leanFor(figure, C, woods));
        expect(W.standable(figure.x, figure.z, woods)).toBe(true);
        expect(W.blocked(eye, { x: figure.x, y: 1.2, z: figure.z }, woods)).toBe(true);
        expect(W.blocked(eye, L.figurePoints(figure, C)[0], woods)).toBe(false);
        // Standing up straight it would be hidden altogether.
        expect(L.figurePoints({ ...figure, pose: 'stand' }, C).every((point) => W.blocked(eye, point, woods))).toBe(true);
        expect(shot.yaw).toBeCloseTo(Math.atan2(figure.x, -figure.z), 12);
        expect(figure.range).toBeGreaterThan(frame.behind.from);
        // With the flashlight on it, it is held, and by its head.
        expect(L.held(L.figureLight(figure, { ...shot, torch: true }, C, woods), C)).toBe(true);
        // Woods with no trunk to look round have nobody looking round one.
        expect(Q.behindTrunk(frame.behind, { ...woods, trunks: [] }, C)).toBe(null);
        expect(Q.stageProof(frame, { ...woods, trunks: [] }, C).figures).toEqual([]);
    });

    test('EYES WHERE THE FIRELIGHT GIVES OUT: in the frame for it every one of them can still step, and some shine', () => {
        const shot = staged('eyes');
        const lit = L.lightFrom(shot, C);
        const shines = shot.figures.map((figure) => {
            const level = L.figureLightWith(figure, lit, C, woods);
            return [L.held(level, C), L.figureShineWith(figure, level, lit, C, woods)];
        });
        expect(shines.filter(([held, shine]) => held && shine > 0)).toEqual([]);
        expect(shines.filter(([, shine]) => shine > 0.2).length).toBeGreaterThanOrEqual(2);
    });

    test('a frame that follows its figure turns by as much as the figure was moved', () => {
        for (const frame of C.qa.proof.filter((one) => one.follow)) {
            const shot = Q.stageProof(frame, woods, C);
            const moved = shot.figures[0].bearing - frame.figures[0].bearing * DEG;
            expect(shot.yaw - frame.yaw * DEG).toBeCloseTo(moved, 12);
            expect(shot.pitch).toBeCloseTo(frame.pitch * DEG, 12);
        }
        // And one that does not, does not.
        expect(staged('ring').yaw).toBe(frameOf('ring').yaw * DEG);
    });

    test('with a trunk planted on a frame\'s bearing, the figure moves and the view goes with it', () => {
        // The real woods may leave every frame's bearing clear, and then a
        // view that never followed anything would look the same.
        const planted = { clearing: 11, trunks: [{ ...W.pointAt(25 * DEG, 20), radius: 0.3 }], tent: null };
        const frame = { name: 'made', follow: true, yaw: 25, pitch: 2, fuel: 0.5, figures: [{ bearing: 25, range: 20, pose: 'stand' }] };
        const shot = Q.stageProof(frame, planted, C);
        const moved = shot.figures[0].bearing - 25 * DEG;
        expect(moved).not.toBe(0);
        expect(shot.yaw - 25 * DEG).toBeCloseTo(moved, 12);
        expect(Q.inTheOpen(shot.figures[0].bearing, 20, planted, C, shot)).toBe(true);
        // The same frame without `follow` moves the figure and leaves the view.
        const fixed = Q.stageProof({ ...frame, follow: false }, planted, C);
        expect(fixed.figures[0].bearing).not.toBe(25 * DEG);
        expect(fixed.yaw).toBe(25 * DEG);
    });

    test('at thirty meters the figure is held by the beam, and by nothing else', () => {
        const shot = staged('thirty');
        const figure = shot.figures[0];
        expect(figure.range).toBe(30);
        expect(L.held(L.figureLight(figure, shot, C, woods), C)).toBe(true);
        expect(L.held(L.figureLight(figure, { ...shot, torch: false }, C, woods), C)).toBe(false);
        // All of it, not one shoulder round a trunk.
        for (const point of L.figurePoints(figure, C)) expect(L.beamAt(point, shot, C, woods)).toBeGreaterThan(C.light.hold);
    });

    test('at the fire\'s edge the figure is lit by the fire and not quite held by it', () => {
        const shot = staged('edge');
        const figure = shot.figures[0];
        const byFire = L.figureLight(figure, { ...shot, torch: false }, C, woods);
        expect(byFire).toBeLessThan(C.light.hold);
        expect(byFire).toBeGreaterThan(C.light.hold * 0.7);
        // The beam is on the ground in front of it, not on it.
        for (const point of L.figurePoints(figure, C)) expect(L.beamAt(point, shot, C, woods)).toBe(0);
    });

    test('at three meters the figure stands inside the circle, in the camp', () => {
        const shot = staged('near');
        const figure = shot.figures[0];
        expect(figure.range).toBe(3);
        expect(figure.range).toBeLessThan(woods.clearing);
        expect(L.held(L.figureLight(figure, { ...shot, torch: false }, C, woods), C)).toBe(true);
        // And with the view on it, the beam is on its head too. THE VIEW
        // IS LEVEL (2026-12-23): it is down at the visitor's height, and
        // nobody has to look up to find its face.
        expect(shot.pitch).toBe(0);
        expect(C.watch.reachAs).toContain(figure.pose);
        expect(L.beamAt(L.figurePoints(figure, C)[0], shot, C, woods)).toBeGreaterThan(0);
    });

    test('the glimpse is the beam alone, weak, on its face, from just out of reach', () => {
        const shot = staged('glimpse');
        const figure = shot.figures[0];
        expect(shot.fuel).toBe(0);
        expect(shot.dim).toBeLessThan(1);
        expect(shot.dim).toBeGreaterThan(0.2);
        expect(figure.pose).toBe('reach');
        expect(figure.range).toBeGreaterThan(C.figure.reach);
        expect(figure.range).toBeLessThan(C.figure.reach + 0.5);
        expect(L.beamAt(L.figurePoints(figure, C)[0], shot, C, woods)).toBeGreaterThan(C.light.hold);
    });

    test('under the flare the whole ring is held, all round the seat', () => {
        const shot = staged('ring');
        expect(shot.flare).toBe(true);
        expect(shot.figures.length).toBeGreaterThanOrEqual(9);
        for (const figure of shot.figures) {
            expect(L.held(L.figureLight(figure, { ...shot, torch: false, fuel: 0 }, C, woods), C)).toBe(true);
        }
        // In front, to each side, and behind.
        const bearings = shot.figures.map((figure) => figure.bearing / DEG);
        expect(bearings.some((b) => Math.abs(b) < 45)).toBe(true);
        expect(bearings.some((b) => b > 60 && b < 135)).toBe(true);
        expect(bearings.some((b) => b < -60 && b > -135)).toBe(true);
        expect(bearings.some((b) => Math.abs(b) > 150)).toBe(true);
    });

    test('the lightning frame has its figures out among the trees, past the fire\'s reach', () => {
        const shot = staged('flash');
        expect(shot.flash).toBe(true);
        expect(shot.figures.length).toBeGreaterThanOrEqual(5);
        for (const figure of shot.figures) {
            expect(figure.range).toBeGreaterThan(woods.clearing);
            expect(L.held(L.figureLight(figure, { yaw: 0, pitch: 0, torch: false, fuel: shot.fuel }, C, woods), C)).toBe(false);
        }
    });

    test('what the address asks for wins over the frame\'s own', () => {
        const asked = { ...Q.NO_QA, yaw: 90, pitch: -10, fuel: 0.25, torch: false };
        const shot = staged('thirty', asked);
        expect(shot.yaw).toBeCloseTo(90 * DEG, 12);
        expect(shot.pitch).toBeCloseTo(-10 * DEG, 12);
        expect(shot.fuel).toBe(0.25);
        expect(shot.torch).toBe(false);
        // A fuel of nothing is an answer, not a blank.
        expect(staged('near', { ...Q.NO_QA, fuel: 0 }).fuel).toBe(0);
        const plain = staged('thirty');
        expect(plain.torch).toBe(true);
        expect(plain.dim).toBe(1);
        expect(plain.fuel).toBe(frameOf('thirty').fuel);
    });
});
