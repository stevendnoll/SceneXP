// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Sound you can see (www/nightmare/js/cues.js, PRD 8.5), and every word the
 * night says (config `words`).
 *
 * A cue is on a side of the VIEW, so it comes round as the visitor turns.
 * The status line is rate limited, because a figure walking is a step a
 * second. And all of it is copy, held to the house style here.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const Q = await import('../www/nightmare/js/cues.js');

const K = C.cues;
const W = C.words.cues;
const DEG = Math.PI / 180;
const HOME = { x: 0, z: 0, yaw: 0 };
const spot = (range, degrees) => [Math.sin(degrees * DEG) * range, 0.05, -Math.cos(degrees * DEG) * range];
const stepAt = (range, degrees) => ({ type: 'step', at: spot(range, degrees) });

describe('a side is a side of the view', () => {
    test('ahead within thirty degrees, behind past a hundred and fifty, left and right between', () => {
        expect(Q.sideOf(0, K)).toBe('ahead');
        expect(Q.sideOf(29 * DEG, K)).toBe('ahead');
        expect(Q.sideOf(-29 * DEG, K)).toBe('ahead');
        expect(Q.sideOf(31 * DEG, K)).toBe('right');
        expect(Q.sideOf(-31 * DEG, K)).toBe('left');
        expect(Q.sideOf(149 * DEG, K)).toBe('right');
        expect(Q.sideOf(-149 * DEG, K)).toBe('left');
        expect(Q.sideOf(151 * DEG, K)).toBe('behind');
        expect(Q.sideOf(-151 * DEG, K)).toBe('behind');
        expect(Q.sideOf(Math.PI, K)).toBe('behind');
    });

    test('a bearing is from where the view points', () => {
        expect(Q.bearingFrom(spot(10, 0), HOME)).toBeCloseTo(0, 9);
        expect(Q.bearingFrom(spot(10, 90), HOME)).toBeCloseTo(90 * DEG, 9);
        expect(Q.bearingFrom(spot(10, -120), HOME)).toBeCloseTo(-120 * DEG, 9);
        expect(Math.abs(Q.bearingFrom(spot(10, 180), HOME))).toBeCloseTo(Math.PI, 9);
        // Turned to face it, it is ahead.
        expect(Q.bearingFrom(spot(10, 135), { x: 0, z: 0, yaw: 135 * DEG })).toBeCloseTo(0, 9);
        expect(Q.bearingFrom(spot(10, 0), { x: 0, z: 0, yaw: 90 * DEG })).toBeCloseTo(-90 * DEG, 9);
    });

    test('so a step behind comes round to the side and then to the front as the visitor turns to it', () => {
        const event = stepAt(12, 180);
        const sides = [0, 60, 120, 170].map((yaw) => Q.cueFor(event, { x: 0, z: 0, yaw: yaw * DEG }, K, W).side);
        expect(sides).toEqual(['behind', 'right', 'right', 'ahead']);
    });
});

describe('THE GLINT IS ONLY EVER AT THE LEFT OR THE RIGHT OF THE VIEW (Steve, 2026-12-20)', () => {
    // "could we only have the left and right sides of the screen flash?
    // Having the top and bottom edges of the screen flash seems a little
    // strange." There were four: the bottom for behind, the top for ahead.
    test('there are two edges, and a night keeps a glint for each and for nothing else', () => {
        expect(Q.EDGES).toEqual(['left', 'right']);
        expect(Object.keys(Q.createCues().glints).sort()).toEqual(['left', 'right']);
        // The words still name four sides.
        expect(Q.SIDES).toEqual(['ahead', 'right', 'behind', 'left']);
    });

    test('an edge is the way to turn: the side a sound is on, and for one behind the shorter way round', () => {
        expect(Q.edgeOf(90 * DEG, K)).toBe('right');
        expect(Q.edgeOf(-90 * DEG, K)).toBe('left');
        // Behind, in its words, and still one edge or the other.
        expect(Q.sideOf(170 * DEG, K)).toBe('behind');
        expect(Q.edgeOf(170 * DEG, K)).toBe('right');
        expect(Q.edgeOf(-170 * DEG, K)).toBe('left');
        // Straight behind is to the right, as a look behind turns for it
        // (main.js gives look.js the same answer for the same bearing).
        expect(Q.edgeOf(Math.PI, K)).toBe('right');
        expect(Q.edgeOf(Q.bearingFrom(spot(9, 180), HOME), K)).toBe('right');
    });

    test('nothing is lit for one in the middle of the view, where the beam already is', () => {
        expect(K.front).toBeGreaterThan(0);
        // Inside the bright middle of the beam, and well inside "ahead".
        expect(K.front).toBeLessThan(C.torch.angle);
        expect(K.front).toBeLessThan(K.ahead);
        expect(Q.edgeOf(0, K)).toBe(null);
        expect(Q.edgeOf(K.front - 0.001, K)).toBe(null);
        expect(Q.edgeOf(-(K.front - 0.001), K)).toBe(null);
        expect(Q.edgeOf(K.front + 0.001, K)).toBe('right');
        expect(Q.edgeOf(-(K.front + 0.001), K)).toBe('left');
        const cues = Q.createCues();
        const out = Q.stepCues(cues, [stepAt(9, 2)], HOME, 1 / 60, K, W);
        expect(out.glints).toEqual({ left: 0, right: 0 });
        // It is still said.
        expect(out.caption).toBe('Leaves crunch, ahead.');
    });

    test('one a little off the middle is "ahead" in its words, and its glint says which way to turn', () => {
        const cue = Q.cueFor(stepAt(9, -20), HOME, K, W);
        expect(cue).toMatchObject({ side: 'ahead', edge: 'left', words: 'Leaves crunch, ahead.' });
        const out = Q.stepCues(Q.createCues(), [stepAt(9, -20)], HOME, 1 / 60, K, W);
        expect(out.glints.left).toBeGreaterThan(0.5);
        expect(out.glints.right).toBe(0);
    });

    test('every cue that has a side has an edge or none, and what has no side has none', () => {
        for (let degrees = -180; degrees <= 180; degrees += 5) {
            const cue = Q.cueFor(stepAt(12, degrees), HOME, K, W);
            expect([null, 'left', 'right']).toContain(cue.edge);
            if (Math.abs(degrees) > K.front / DEG) expect(cue.edge).toBe(degrees < 0 ? 'left' : 'right');
        }
        expect(Q.cueFor({ type: 'heart', distance: 3 }, HOME, K, W).edge).toBe(null);
    });

    test('THE NEAREST SOUND DEAD AHEAD LIGHTS NOTHING, and puts out a farther one\'s: the light never says to turn away from it', () => {
        const cues = Q.createCues();
        Q.stepCues(cues, [stepAt(15, -90)], HOME, 1 / 60, K, W);
        expect(cues.glints.left).toBeGreaterThan(0.5);
        const out = Q.stepCues(cues, [stepAt(6, 0)], HOME, 1 / 60, K, W);
        expect(out.glints).toEqual({ left: 0, right: 0 });
        // And the farther one does not have it back at its next step.
        expect(Q.stepCues(cues, [stepAt(14.25, -90)], HOME, 1 / 60, K, W).glints.left).toBe(0);
    });
});

describe('a cue', () => {
    test('a step says where it is, and that it is close when it is', () => {
        expect(Q.cueFor(stepAt(20, 180), HOME, K, W)).toMatchObject({ type: 'step', side: 'behind', words: 'Leaves crunch, behind you.' });
        expect(Q.cueFor(stepAt(20, -90), HOME, K, W).words).toBe('Leaves crunch, to your left.');
        expect(Q.cueFor(stepAt(20, 90), HOME, K, W).words).toBe('Leaves crunch, to your right.');
        expect(Q.cueFor(stepAt(20, 5), HOME, K, W).words).toBe('Leaves crunch, ahead.');
        expect(Q.cueFor(stepAt(K.near - 0.1, 180), HOME, K, W).words).toBe('Leaves crunch, close behind you.');
        expect(Q.cueFor(stepAt(K.near + 0.1, 180), HOME, K, W).words).toBe('Leaves crunch, behind you.');
    });

    test('THE TALLEST ONE\'S STEPS ARE SAID TO BE HEAVY (2026-12-19), near and far, and are not when it is going away', () => {
        const tread = (range, degrees, extra = {}) => Q.cueFor({ ...stepAt(range, degrees), kind: 'giant', ...extra }, HOME, K, W);
        expect(tread(20, 180).words).toBe('Heavy steps, behind you.');
        expect(tread(20, -90).words).toBe('Heavy steps, to your left.');
        expect(tread(K.near - 0.1, 90).words).toBe('Heavy steps, close on your right.');
        expect(tread(K.near + 0.1, 5).words).toBe('Heavy steps, ahead.');
        // One that has given up is not cued, whatever its size.
        expect(tread(20, 180, { away: true })).toBe(null);
        // Its glint is a step's: by its distance, and it is the nearest's.
        expect(tread(12, 180).strength).toBe(Q.cueFor(stepAt(12, 180), HOME, K, W).strength);
        // And a tall one's step is still the leaves.
        expect(Q.cueFor({ ...stepAt(20, 180), kind: 'tall' }, HOME, K, W).words).toBe('Leaves crunch, behind you.');
    });

    test('their knock is far when it is far, and breath is breath', () => {
        const knock = (range) => Q.cueFor({ type: 'knock', at: spot(range, -90) }, HOME, K, W).words;
        expect(knock(40)).toBe('A knock on wood, far to your left.');
        expect(knock(8)).toBe('A knock on wood, to your left.');
        expect(Q.cueFor({ type: 'breath', at: spot(2, 180) }, HOME, K, W).words).toBe('Breathing, behind you.');
    });

    test('it is stronger the nearer it is, and never nothing', () => {
        const strength = (range) => Q.cueFor(stepAt(range, 90), HOME, K, W).strength;
        expect(strength(1)).toBeGreaterThan(0.95);
        expect(strength(10)).toBeGreaterThan(strength(30));
        expect(strength(30)).toBeGreaterThan(0.2);
        expect(strength(400)).toBe(0.2);
    });

    test('what is drawn, or has no place, has no cue', () => {
        // The tick of a figure caught is the figure, standing in the beam.
        expect(Q.cueFor({ type: 'held', at: spot(10, 0) }, HOME, K, W)).toBe(null);
        expect(Q.cueFor({ type: 'fed' }, HOME, K, W)).toBe(null);
        expect(Q.cueFor({ type: 'step' }, HOME, K, W)).toBe(null);
        expect(Q.cueFor(null, HOME, K, W)).toBe(null);
        expect(Q.wordsKey('torch-on', 3, K)).toBe(null);
    });

    test('every cued sound has words for all four sides', () => {
        expect(Q.cueFor({ type: 'snap', at: spot(9, 90) }, HOME, K, W).words).toBe('A twig snaps, to your right.');
        for (const key of ['step', 'stepNear', 'snap', 'knock', 'knockFar', 'breath', 'patter', 'patterNear', 'tread', 'treadNear', 'turned', 'thunder', 'owl', 'branch', 'animal']) {
            expect(Object.keys(W[key]).sort()).toEqual([...Q.SIDES].sort());
        }
        // And there are no words nothing asks for.
        expect(Object.keys(W).sort())
            .toEqual([
                'animal', 'branch', 'breath', 'heart', 'knock', 'knockFar', 'owl', 'patter', 'patterNear',
                // The fright (2026-12-20): three quick knocks, one running,
                // the tent shaken, and the knock that ends a silence.
                'raps', 'run', 'shake', 'slam',
                'snap', 'step', 'stepNear', 'thunder', 'tread', 'treadNear', 'turned'
            ]);
        // A heart is in the visitor, so it has one line and no side.
        expect(W.heart).toBe('Your heart is beating faster. One of them is close.');
    });

    test('A SMALL ONE\'S QUICK STEPS HAVE THEIR OWN WORDS, since they ask for a quicker answer', () => {
        const small = (range, degrees) => Q.cueFor({ ...stepAt(range, degrees), kind: 'small' }, HOME, K, W);
        expect(small(20, 180)).toMatchObject({ type: 'step', side: 'behind', words: 'Quick steps, behind you.' });
        expect(small(20, -90).words).toBe('Quick steps, to your left.');
        expect(small(K.near - 0.1, 90).words).toBe('Quick steps, close on your right.');
        expect(small(K.near - 0.1, 0).words).toBe('Quick steps, close ahead.');
        // A tall one's, and a caller's, are the leaves as before.
        expect(Q.cueFor({ ...stepAt(20, 180), kind: 'tall' }, HOME, K, W).words).toBe('Leaves crunch, behind you.');
        expect(Q.cueFor({ ...stepAt(20, 180), kind: 'caller' }, HOME, K, W).words).toBe('Leaves crunch, behind you.');
    });

    test('A CALLER\'S KNOCK IS A KNOCK, far when it is far', () => {
        const call = (range) => Q.cueFor({ type: 'call', kind: 'caller', at: spot(range, 90) }, HOME, K, W);
        expect(call(23).words).toBe('A knock on wood, to your right.');
        expect(call(K.far + 1).words).toBe('A knock on wood, far to your right.');
        expect(call(23).side).toBe('right');
    });

    test('ONE THAT HAS GIVEN UP IS CUED ONCE, AS IT TURNS, and its steps away not at all', () => {
        // A glint for each step would point the light at the one thing
        // that no longer needs it.
        expect(Q.cueFor({ type: 'turned', kind: 'tall', at: spot(14, -90) }, HOME, K, W))
            .toMatchObject({ side: 'left', words: 'It turns back to the trees, on your left.' });
        expect(Q.cueFor({ ...stepAt(14, -90), away: true, kind: 'tall' }, HOME, K, W)).toBe(null);
        expect(Q.cueFor({ ...stepAt(2, 180), away: true, kind: 'small' }, HOME, K, W)).toBe(null);
        expect(Q.wordsKey('step', 3, K, { away: true })).toBe(null);
        // Giving up itself is in the beam, under its ring, and said by the
        // status line.
        expect(Q.cueFor({ type: 'broke', at: spot(14, 0) }, HOME, K, W)).toBe(null);
        // Nor is a stick cued: it is thrown where the visitor is looking.
        for (const type of ['thrown', 'landed', 'spent']) expect(Q.cueFor({ type, at: spot(8, 0) }, HOME, K, W)).toBe(null);
    });
});

describe('over time', () => {
    const DT = 1 / 60;
    const run = (cues, seconds, events = []) => {
        let out = null;
        const said = [];
        for (let i = 0; i < Math.round(seconds / DT); i++) {
            out = Q.stepCues(cues, i === 0 ? events : [], HOME, DT, K, W);
            if (out.say) said.push(out.say);
        }
        return { out, said };
    };

    test('a glint is on the sound\'s side, and fades', () => {
        const cues = Q.createCues();
        // Behind, and so at the edge that is the shorter way round to it.
        const first = { ...Q.stepCues(cues, [stepAt(8, -170)], HOME, DT, K, W).glints };
        expect(first.left).toBeGreaterThan(0.8);
        expect(first.right).toBe(0);
        const half = run(cues, K.glint / 2).out;
        expect(half.glints.left).toBeGreaterThan(0.3);
        expect(half.glints.left).toBeLessThan(first.left * 0.6);
        expect(run(cues, K.glint).out.glints.left).toBe(0);
    });

    test('a nearer sound on the same side is not dimmed by a farther one after it', () => {
        const cues = Q.createCues();
        Q.stepCues(cues, [stepAt(3, 180)], HOME, DT, K, W);
        const strong = cues.glints.right;
        expect(strong).toBeGreaterThan(0.8);
        Q.stepCues(cues, [stepAt(30, 180)], HOME, DT, K, W);
        expect(cues.glints.right).toBeGreaterThan(strong - 0.05);
    });

    describe('ONLY THE NEAREST SOUND LIGHTS THE EDGE OF THE VIEW (Steve, 2026-12-19)', () => {
        const lit = (glints) => Object.keys(glints).filter((side) => glints[side] > 0);
        // Two of them walking, a step each every `every` seconds: one near
        // and behind (which is the right edge's, the shorter way round),
        // one farther off and to the left, half a beat apart.
        const walk = (cues, seconds, { near = true, far = true, every = 1.3 } = {}) => {
            const seen = new Set();
            let most = 0;
            const frames = Math.round(seconds / DT);
            const beat = Math.round(every / DT);
            for (let i = 0; i < frames; i++) {
                const events = [];
                if (near && i % beat === 0) events.push(stepAt(7, 180));
                if (far && i % beat === Math.round(beat / 2)) events.push(stepAt(15, -90));
                const out = Q.stepCues(cues, events, HOME, DT, K, W);
                for (const side of lit(out.glints)) seen.add(side);
                most = Math.max(most, lit(out.glints).length);
            }
            return { sides: [...seen], most };
        };

        test('with two of them walking, the light is on the nearer one\'s side and on no other', () => {
            const both = walk(Q.createCues(), 12);
            expect(both.sides).toEqual(['right']);
            expect(both.most).toBe(1);
            // The slowest step there is (the slowest kind's, in the first
            // act) is the one it has to outlast: the tallest one is slower
            // than a tall one, and it must keep its own glint from one of
            // its steps to the next.
            const pace = Math.max(...Object.values(C.watch.kinds).map((kind) => kind.pace));
            expect(pace).toBe(C.watch.kinds.giant.pace);
            const slowest = Math.max(...Object.values(C.levels).map((level) => level.stepEvery[0])) * pace;
            expect(K.keep).toBeGreaterThan(slowest);
            expect(walk(Q.createCues(), 12, { every: slowest }).sides).toEqual(['right']);
        });

        test('the farther one has it when the nearer has been quiet for a moment, and not before', () => {
            const cues = Q.createCues();
            Q.stepCues(cues, [stepAt(7, 180)], HOME, DT, K, W);
            run(cues, K.keep - 0.2);
            expect(Q.stepCues(cues, [stepAt(15, -90)], HOME, DT, K, W).glints.left).toBe(0);
            run(cues, 0.3);
            const out = Q.stepCues(cues, [stepAt(15, -90)], HOME, DT, K, W);
            expect(out.glints.left).toBeGreaterThan(0.5);
            expect(lit(out.glints)).toEqual(['left']);
            // And a farther one walking alone is lit at every step.
            expect(walk(Q.createCues(), 6, { near: false }).sides).toEqual(['left']);
        });

        test('a nearer sound takes it at once, and what was fading on another side goes out', () => {
            const cues = Q.createCues();
            Q.stepCues(cues, [stepAt(15, -90)], HOME, DT, K, W);
            expect(cues.glints.left).toBeGreaterThan(0.5);
            const out = Q.stepCues(cues, [stepAt(7, 180)], HOME, DT, K, W);
            expect(lit(out.glints)).toEqual(['right']);
            expect(out.glints.right).toBeGreaterThan(0.8);
            // Two sounds in one moment: the nearer, whichever came first.
            for (const events of [[stepAt(15, -90), stepAt(7, 180)], [stepAt(7, 180), stepAt(15, -90)]]) {
                expect(lit(Q.stepCues(Q.createCues(), events, HOME, DT, K, W).glints)).toEqual(['right']);
            }
        });

        test('one of them followed round by the view has one side lit at a time', () => {
            const cues = Q.createCues();
            expect(lit(Q.stepCues(cues, [stepAt(9, 180)], HOME, DT, K, W).glints)).toEqual(['right']);
            // Turned to the left, and past it: it is the left's now, and
            // the right has gone out.
            const turned = Q.stepCues(cues, [stepAt(8.25, 180)], { x: 0, z: 0, yaw: -100 * DEG }, DT, K, W);
            expect(lit(turned.glints)).toEqual(['left']);
        });

        test('a knock to be answered takes the light from anything, and no step takes it back', () => {
            const cues = Q.createCues();
            Q.stepCues(cues, [stepAt(3, 180)], HOME, DT, K, W);
            const knock = Q.stepCues(cues, [{ type: 'call', at: spot(27, -90) }], HOME, DT, K, W);
            expect(lit(knock.glints)).toEqual(['left']);
            expect(lit(Q.stepCues(cues, [stepAt(3, 180)], HOME, DT, K, W).glints)).toEqual(['left']);
        });

        test('what has no glint takes nobody\'s: thunder, and the heart', () => {
            const cues = Q.createCues();
            Q.stepCues(cues, [stepAt(15, 90)], HOME, DT, K, W);
            const out = Q.stepCues(cues, [{ type: 'thunder', at: spot(2, 180) }, { type: 'heart', distance: 1 }], HOME, DT, K, W);
            expect(lit(out.glints)).toEqual(['right']);
            // And the walker is still the one that has it.
            expect(Q.stepCues(cues, [stepAt(20, -90)], HOME, DT, K, W).glints.left).toBe(0);
        });

        test('EVERY ONE OF THEM STILL HAS ITS TURN AT THE WORDS: the caption is not the glint\'s', () => {
            const cues = Q.createCues();
            Q.stepCues(cues, [stepAt(7, 180)], HOME, DT, K, W);
            run(cues, K.hold + 0.1);
            const out = Q.stepCues(cues, [stepAt(15, -90)], HOME, DT, K, W);
            expect(out.caption).toBe('Leaves crunch, to your left.');
            expect(out.glints.left).toBe(0);
        });
    });

    test('A FALSE ALARM IS SAID TO BE WHAT IT IS, and its glint is the faint one', () => {
        // A visitor with no sound is told as much as one who can hear the
        // difference: an owl is an owl, and is not put to them as a step.
        for (const [kind, words] of [['owl', 'An owl calls, to your right.'], ['branch', 'A branch falls, to your right.'], ['animal', 'A small animal runs off, to your right.']]) {
            const cue = Q.cueFor({ type: 'alarm', kind, at: spot(14, 90) }, HOME, K, W);
            expect(cue).toMatchObject({ side: 'right', words });
            expect(cue.strength).toBeLessThan(Q.cueFor(stepAt(14, 90), HOME, K, W).strength * 0.6);
            expect(cue.strength).toBeGreaterThan(0.1);
        }
        expect(Q.cueFor({ type: 'alarm', kind: 'wolf', at: spot(14, 90) }, HOME, K, W)).toBe(null);
    });

    test('A KNOCK THAT DRAWS THE FIRE DOWN is the brightest glint there is, however far off', () => {
        const far = Q.cueFor({ type: 'call', at: spot(27, -90) }, HOME, K, W);
        expect(far).toMatchObject({ side: 'left', words: W.knockFar.left });
        expect(far.strength).toBeGreaterThanOrEqual(K.call);
        expect(far.strength).toBeGreaterThan(Q.cueFor(stepAt(6, -90), HOME, K, W).strength);
    });

    test('THE HEART IS WORDS, and no glint on any side', () => {
        const cues = Q.createCues();
        const out = Q.stepCues(cues, [{ type: 'heart', distance: 4.2 }], HOME, DT, K, W);
        expect(out.caption).toBe(W.heart);
        expect(out.say).toBe(W.heart);
        expect(out.glints).toEqual({ left: 0, right: 0 });
    });

    test('THE HEART\'S WORDS ARE NOT TALKED OVER BY THE BREATH THAT BEGINS WITH IT (2026-12-19): said once, they have their moment, and then the breath has the line', () => {
        // Both begin at five meters, in the same frame, in either order.
        const breath = { type: 'breath', at: spot(4.7, 90) };
        const heart = { type: 'heart', distance: 4.7 };
        for (const events of [[heart, breath], [breath, heart]]) {
            const cues = Q.createCues();
            const out = Q.stepCues(cues, events, HOME, DT, K, W);
            expect(out.caption).toBe(W.heart);
            // The breath still lights its side at once.
            expect(out.glints.right).toBeGreaterThan(0);
            // A breath a moment later does not take the line either...
            for (let t = 0; t < K.hold - 0.2; t += DT) Q.stepCues(cues, [], HOME, DT, K, W);
            expect(Q.stepCues(cues, [breath], HOME, DT, K, W).caption).toBe(W.heart);
            // ...and the next one, three seconds on, does.
            for (let t = 0; t < 0.4; t += DT) Q.stepCues(cues, [], HOME, DT, K, W);
            expect(Q.stepCues(cues, [breath], HOME, DT, K, W).caption).toBe(W.breath.right);
        }
        // A knock to be answered is not kept waiting by it.
        const cues = Q.createCues();
        Q.stepCues(cues, [heart], HOME, DT, K, W);
        expect(Q.stepCues(cues, [{ type: 'call', at: spot(27, -90) }], HOME, DT, K, W).caption).toBe(W.knockFar.left);
    });

    test('THE CAPTION STAYS LONG ENOUGH TO BE READ: a farther sound waits, a nearer one and a knock do not', () => {
        const at = (event, after) => {
            const cues = Q.createCues();
            Q.stepCues(cues, [stepAt(5, 180)], HOME, DT, K, W);
            run(cues, after);
            return Q.stepCues(cues, [event], HOME, DT, K, W).caption;
        };
        expect(at(stepAt(20, 90), K.hold * 0.5)).toBe('Leaves crunch, behind you.');
        expect(at(stepAt(20, 90), K.hold + 0.1)).toBe('Leaves crunch, to your right.');
        expect(at(stepAt(4.5, 90), K.hold * 0.2)).toBe('Leaves crunch, to your right.');
        expect(at({ type: 'call', at: spot(27, 90) }, K.hold * 0.2)).toBe(W.knockFar.right);
        // And nothing that is out there takes a knock's words off at once.
        const cues = Q.createCues();
        Q.stepCues(cues, [{ type: 'call', at: spot(27, 90) }], HOME, DT, K, W);
        expect(Q.stepCues(cues, [stepAt(3, 180)], HOME, DT, K, W).caption).toBe(W.knockFar.right);
    });

    test('the caption is a sound\'s words, for a moment', () => {
        const cues = Q.createCues();
        expect(Q.stepCues(cues, [stepAt(8, 180)], HOME, DT, K, W).caption).toBe('Leaves crunch, behind you.');
        expect(run(cues, K.caption - 0.2).out.caption).toBe('Leaves crunch, behind you.');
        expect(run(cues, 0.4).out.caption).toBe('');
    });

    test('THE STATUS LINE IS NOT READ A STEP A SECOND: once every few seconds at most', () => {
        const cues = Q.createCues();
        const said = [];
        // A figure walking round the seat for twenty seconds, a step every 1.1.
        let next = 0;
        for (let t = 0; t < 20; t += DT) {
            const events = [];
            if (t >= next) {
                events.push(stepAt(12, 180 - t * 12));
                next += 1.1;
            }
            const out = Q.stepCues(cues, events, HOME, DT, K, W);
            if (out.say) said.push({ t, words: out.say });
        }
        expect(said.length).toBeGreaterThanOrEqual(2);
        for (let i = 1; i < said.length; i++) expect(said[i].t - said[i - 1].t).toBeGreaterThanOrEqual(K.every - 0.02);
        // It said where the figure was, and then where it had got to.
        expect(said[0].words).toBe('Leaves crunch, behind you.');
        expect(new Set(said.map((one) => one.words)).size).toBeGreaterThan(1);
    });

    test('the same words are not said again until a while has gone by', () => {
        const cues = Q.createCues();
        const said = [];
        let next = 0;
        for (let t = 0; t < K.again * 2 + 3; t += DT) {
            const events = [];
            if (t >= next) {
                events.push(stepAt(12, 180));
                next += 1.1;
            }
            const out = Q.stepCues(cues, events, HOME, DT, K, W);
            if (out.say) said.push(t);
        }
        expect(said).toHaveLength(3);
        expect(said[1] - said[0]).toBeGreaterThanOrEqual(K.again - 0.02);
    });

    test('of several sounds at once, the nearest is the one said', () => {
        const cues = Q.createCues();
        const out = Q.stepCues(cues, [stepAt(25, 90), stepAt(3, -90), stepAt(14, 180)], HOME, DT, K, W);
        expect(out.say).toBe('Leaves crunch, close on your left.');
    });
});

describe('THE HOUSE STYLE, for every word the night says', () => {
    /** Every string in the words block, with where it is. */
    const all = [];
    const walk = (node, path) => {
        if (typeof node === 'string') all.push([path, node]);
        else for (const [key, value] of Object.entries(node)) walk(value, `${path}.${key}`);
    };
    walk(C.words, 'words');

    /** A LABEL is not a line: the word on the hour's chip before there is
     *  an hour, the words under the dial over the fire and under the ring
     *  on one of them, and what the share card's two buttons say
     *  (2026-12-21). */
    const isLabel = (path) => ['words.clock.', 'words.feed.ring.', 'words.press.ring.', 'words.share.picture.', 'words.share.video.'].some((start) => path.startsWith(start));

    /** A NUMBER is a word that goes in a line. */
    const isNumber = (path) => path.startsWith('words.status.numbers.');

    test('there are words, and each is a sentence', () => {
        expect(all.length).toBeGreaterThan(55);
        for (const [path, words] of all) {
            if (isLabel(path) || isNumber(path)) continue;
            // The line a visitor shares ends by asking (PRD 4.8), and so
            // does what is written on a picture of the night. Nothing
            // else the night says is a question.
            const asks = path.startsWith('words.end.share.') || path.startsWith('words.share.ask.');
            const ending = asks ? /^[A-Z].*[.?]$/ : /^(?:[A-Z]|\{count\}).*\.$/;
            expect(`${path}: ${ending.test(words)}`).toBe(`${path}: true`);
        }
    });

    test('but for the labels, which are a few plain words with no stop', () => {
        const labels = all.filter(([path]) => isLabel(path));
        expect(labels.map(([path]) => path).sort()).toEqual([
            'words.clock.dusk', 'words.feed.ring.filling', 'words.feed.ring.idle',
            'words.press.ring.filling', 'words.press.ring.idle',
            'words.share.picture.save', 'words.share.picture.share',
            'words.share.video.make', 'words.share.video.save', 'words.share.video.share'
        ]);
        for (const [path, words] of labels) {
            expect(`${path}: ${/^[A-Z][a-z ]+$/.test(words)}`).toBe(`${path}: true`);
            expect(words.split(' ').length).toBeLessThanOrEqual(5);
        }
        // The dial says what to do, and then to keep doing it.
        expect(C.words.feed.ring.idle).toMatch(/^Hold /);
        expect(C.words.feed.ring.filling).toMatch(/holding$/);
        expect(C.words.feed.ring.filling).not.toBe(C.words.feed.ring.idle);
        // And so does the ring on one of them (2026-12-20, evening), which
        // says what the hold is for, since the same hold feeds the fire.
        expect(C.words.press.ring.idle).toBe('Hold to burn');
        expect(C.words.press.ring.idle).not.toBe(C.words.feed.ring.idle);
        expect(C.words.press.ring.filling).toMatch(/holding$/);
    });

    test('a place for an hour or a night\'s name is one the page fills, and no other', () => {
        const places = new Set();
        for (const [, words] of all) for (const m of words.matchAll(/\{(\w+)\}/g)) places.add(m[1]);
        // (`seconds` is how long a video is, or has left: the share card.)
        expect([...places].sort()).toEqual(['clock', 'count', 'hour', 'level', 'seconds']);
        // The one that begins a line is a word with a capital.
        for (const word of C.words.status.numbers) expect(word).toMatch(/^[A-Z][a-z]+$/);
        // And no line is left holding a brace that is not a place.
        for (const [path, words] of all) expect(`${path}: ${/[{}]/.test(words.replace(/\{\w+\}/g, ''))}`).toBe(`${path}: false`);
    });

    test('no em-dashes, no semicolons, no exclamation marks, nothing shouted', () => {
        for (const [path, words] of all) {
            expect(`${path}: ${/[—–;!]/.test(words)}`).toBe(`${path}: false`);
            expect(`${path}: ${/\b[A-Z]{3,}\b/.test(words)}`).toBe(`${path}: false`);
        }
    });

    test('American spelling, and "around" for looking', () => {
        for (const [path, words] of all) {
            expect(`${path}: ${/colour|grey|towards|whilst|centre|metre/i.test(words)}`).toBe(`${path}: false`);
            expect(`${path}: ${/look round|way round/i.test(words)}`).toBe(`${path}: false`);
        }
    });

    test('they are never named, and nothing is said that would not be true', () => {
        for (const [path, words] of all) {
            expect(`${path}: ${/figure|watcher|monster|creature|statue/i.test(words)}`).toBe(`${path}: false`);
        }
    });

    test('a line is short enough to read at a glance', () => {
        for (const [path, words] of all) expect(`${path}: ${words.length <= 84}`).toBe(`${path}: true`);
    });

    test('THE FEEDING LINE SAYS WHAT IS TRUE OF THE PAGE: face the fire, and a ring shows on it', () => {
        // "Look at it" was the line at N3, and the fire could be looked at
        // from the opening view without being "looked at".
        // (It began "Your fire is low." until 2026-12-20's evening, when it
        // was said at dusk. It is said in the dark now, after the first of
        // them has been burned, and the fire may not be.)
        expect(C.words.feed.desktop).toBe('Face your fire and hold Space or the mouse button to add a log.');
        expect(C.words.feed.touch).toBe('Face your fire and hold the fire button to add a log.');
        expect(C.words.feed.aim).toMatch(/face your fire/);
        expect(C.words.feed.aim).toMatch(/ring/);
        // And night falling no longer says a flashlight came on: it was on.
        expect(C.words.status.dark).toBe('Night has fallen.');
    });
});

describe('the storm, for a visitor without sound (TASKS N5)', () => {
    test('THUNDER HAS WORDS AND NO GLINT: it is not one of them, and is nothing to turn toward', () => {
        const thunder = { type: 'thunder', at: [0, C.weather.thunder.height, -40] };
        const cue = Q.cueFor(thunder, HOME, K, W);
        expect(cue.words).toBe('Thunder, ahead.');
        expect(cue.strength).toBe(0);
        const out = Q.stepCues(Q.createCues(), [thunder], HOME, 1 / 60, K, W);
        expect(out.caption).toBe('Thunder, ahead.');
        for (const side of Q.SIDES) expect(out.glints[side] || 0).toBe(0);
    });

    test('one staring down is told of as it turns back, and those a flare drove are not told of one by one', () => {
        const turned = { type: 'turned', kind: 'tall', at: spot(12, 90) };
        expect(Q.cueFor({ ...turned, driven: false }, HOME, K, W).words).toBe(W.turned.right);
        expect(Q.cueFor({ ...turned, driven: true }, HOME, K, W)).toBe(null);
        // The status line says it of all of them, once.
        expect(C.words.status.flare.driven).toMatch(/^They /);
    });
});
