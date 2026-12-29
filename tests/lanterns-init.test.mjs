// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * THE WALK, ON ITS PAGE (www/lanterns): main.js boots under the DOM and THREE
 * stubs, and everything here goes on through the page itself, from the first
 * press to the black at the end. The page around the walk, its settings, its
 * sound board and its markup, is tests/lanterns-page.
 *
 * Under the stub a position reads back as nothing, so what is drawn is
 * measured in tests/lanterns-stage and tests/lanterns-walkview, on real
 * three.js, and the input's own rules in tests/lanterns-look.
 */
import { jest } from '@jest/globals';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';
import { installFakeAudio } from './helpers/fake-audio.mjs';
import { rememberWhatIsMade } from './helpers/lanterns-remember.mjs';

await rememberWhatIsMade(jest);
const { LANTERNS_CONFIG: CONFIG } = await import('../www/lanterns/js/config.js');
const { WALK } = await import('../www/lanterns/js/walkground.js');

describe('main.js, booted without a browser', () => {
    let dom;
    let main;

    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        if (main && main.__test__) main.__test__.dispose();
        main = null;
        jest.clearAllTimers();
        jest.useRealTimers();
        if (dom) dom.uninstall();
        dom = null;
    });

    /** Boot the page. `hostname` and `search` are its address. `lockable`
     *  gives the canvas a mouse to hand over, and counts the asks. */
    async function boot({ hostname = 'www.scenexp.com', search = '', touch = false, webgl = true, still = false, lockable = false } = {}) {
        installThree();
        dom = installDom();
        // A recording AudioContext, so a test can say none was ever made.
        dom.audio = installFakeAudio(dom.windowStub);
        Object.assign(dom.windowStub.location, { hostname, search });
        dom.windowStub.matchMedia = (media) => ({
            media,
            matches: (touch && /coarse/.test(media)) || (still && /reduced-motion/.test(media))
        });
        if (!webgl) delete dom.windowStub.WebGL2RenderingContext;
        dom.asked = 0;
        if (lockable) dom.el('game-canvas').requestPointerLock = () => { dom.asked += 1; };
        jest.resetModules();
        main = await import('../www/lanterns/js/main.js');
        await flushAsync(40);
        // (The walk's figures are made as the page starts: a real moment.)
        for (let i = 0; webgl && i < 800 && main.getState().phase === 'loading'; i++) await new Promise((go) => { setImmediate(go); });
        return main;
    }
    const key = (type, code) => fire(dom.documentStub, type, { code, target: dom.documentStub.body });
    const lock = (on = true) => {
        dom.documentStub.pointerLockElement = on ? dom.el('game-canvas') : null;
        fire(dom.documentStub, 'pointerlockchange');
    };
    const tick = (frames = 1, delta = 1 / 60) => {
        for (let i = 0; i < frames; i++) main.frame(delta);
    };
    /** The sound board's panel, or nothing. */
    const boardPanel = () => dom.documentStub.body.children.find((node) => node.id === 'qa-board') || null;
    /** Tell the page its tab is hidden, or back. */
    const hideTab = (hidden) => {
        dom.documentStub.hidden = hidden;
        dom.documentStub.visibilityState = hidden ? 'hidden' : 'visible';
        fire(dom.documentStub, 'visibilitychange');
    };

    // ---- The sound (N2) -----------------------------------------------------

    /** What there is to press, on the first screen. */
    const BEGIN = 'Turn on your flashlight';
    /** Boot the walk, on a local address so that its seed can be named, and
     *  without the opening (which has its own tests) unless it is asked for.
     *  And the walk that was the same every time, for it to be known who is on
     *  each stretch: what is drawn for a visitor has tests of its own. */
    async function bootWalk(options = {}) {
        await boot({ hostname: 'localhost', search: '?seed=2&opening=off&trip=first', ...options });
        expect(main.getState().phase).toBe('looking');
        const card = dom.documentStub.body.children.find((node) => node.id === 'walk-card');
        const buttons = [];
        const walkIn = (node) => { for (const child of node.children || []) { if (child.tagName === 'BUTTON') buttons.push(child); walkIn(child); } };
        walkIn(card);
        return { card, press: (words) => buttons.find((b) => b.textContent === words).click(), walk: () => main.getState().walk };
    }

    test('THE WALK IS THE GAME: a card, then W walks, Escape stops it, and it goes on (2026-12-24)', async () => {
        const { card, press, walk } = await bootWalk();
        expect(card.getAttribute('aria-modal')).toBe('true');
        expect(card.classList.contains('hidden')).toBe(false);
        expect(walk()).toMatchObject({ phase: 'card', leg: 0, figures: { her: 'away', smile: 'away', blind: 'away' } });
        // Nothing moves, and nothing is heard, behind the card.
        key('keydown', 'KeyW');
        const start = walk().me;
        const { unmade } = walk();
        expect(unmade).toBeGreaterThan(0);
        tick(unmade, 1 / 30);
        expect(walk().me).toEqual(start);
        // THEIR VOICES ARE MADE WHILE THE CARD IS UP, one a frame, so none
        // of them has to be in the middle of a fright.
        expect(walk().unmade).toBe(0);
        key('keyup', 'KeyW');
        expect(dom.audio.contexts).toHaveLength(0);
        press(BEGIN);
        expect(dom.audio.contexts).toHaveLength(1);
        expect(walk().phase).toBe('playing');
        expect(card.classList.contains('hidden')).toBe(true);
        expect(dom.el('night-hud').classList.contains('hidden')).toBe(false);
        const yaw = main.getState().view.yaw;
        key('keydown', 'KeyW');
        tick(60, 1 / 30);
        const { me, prompt } = walk();
        // (And nothing in the camp is in the way of the first of it.)
        expect(Math.hypot(me.x - start.x, me.z - start.z)).toBeGreaterThan(2);
        expect(prompt).toMatch(/^Walk to the small light.\nW, A, S and D walk/);
        // W walks, and does not tip the view as it does at the fire.
        expect(main.getState().view.pitch).toBe(0);
        // The arrows still turn it.
        key('keyup', 'KeyW');
        key('keydown', 'ArrowRight');
        tick(15, 1 / 30);
        key('keyup', 'ArrowRight');
        expect(main.getState().view.yaw).toBeGreaterThan(yaw);
        key('keydown', 'Escape');
        expect(walk().phase).toBe('paused');
        const was = walk();
        tick(30, 1 / 30);
        expect(walk().time).toBe(was.time);
        press('Resume');
        tick(3, 1 / 30);
        expect(walk().time).toBeGreaterThan(was.time);
    }, 60000);

    /** Everything of one kind inside a node. */
    const within = (node, tag) => (node.children || []).flatMap((child) => [...(child.tagName === tag ? [child] : []), ...within(child, tag)]);
    /** What can be pressed on the walk's card, as it is. */
    const offered = (card) => within(card, 'BUTTON').filter((b) => !b.classList.contains('hidden') && !(b.parentNode && b.parentNode.hidden)).map((b) => b.textContent);
    const slate = () => dom.documentStub.body.children.find((node) => node.id === 'walk-slate');
    /** The game offered on the walk's card, and whether it is shown. */
    const onwardOn = (card) => {
        const link = within(card, 'A').find((one) => one.id === 'walk-next-link');
        return { shown: !link.parentNode.hidden && link.parentNode.style.display !== 'none', goes: link.href };
    };

    test('THE FIRST SCREEN IS ONE LINE AND ONE BUTTON, and what the button does is her (2026-12-25): the name of it comes after, and then they are on their way', async () => {
        const { card, press, walk } = await bootWalk({ search: '?seed=2&trip=first' });
        expect(card.classList.contains('is-opening')).toBe(true);
        expect(offered(card)).toEqual([BEGIN, 'Begin without sound', 'How to play', 'Settings']);
        expect(onwardOn(card).shown).toBe(false);
        // Its name is read out, and not shown yet.
        expect(within(card, 'H2')[0].textContent).toBe('Five Lanterns');
        expect(within(card, 'H2')[0].classList.contains('sr-only')).toBe(true);
        expect(walk()).toMatchObject({ phase: 'card', opening: null, figures: { her: 'away' } });
        press(BEGIN);
        expect(walk()).toMatchObject({ phase: 'playing', opening: 'woods', torch: { on: false } });
        expect(card.classList.contains('hidden')).toBe(true);
        const captions = new Set();
        const on = (part, most) => { for (let i = 0; i < most * 30 && walk().opening !== part; i++) { tick(1, 1 / 30); captions.add(walk().caption); } };
        /** The loud ones, of what has been heard so far. */
        const loud = () => walk().said.filter((voice) => ['wail', 'howl', 'drawn', 'broken'].includes(voice));
        // She is there as the light comes on, and hardly heard.
        on('far', 3);
        tick(15, 1 / 30);
        expect(walk()).toMatchObject({ torch: { on: true }, figures: { her: 'shown' }, prompt: '' });
        expect(walk().said).toContain('sob');
        const level = Math.abs(walk().torch.sway.x);
        // It dies, and there are bare feet.
        on('gone', 9);
        expect(walk().said.filter((voice) => voice === 'stepRun').length).toBeGreaterThan(8);
        on('behind', 9);
        tick(1, 1 / 30);
        expect(walk().prompt).toBe('Look behind you.\nMove the mouse, or press B.');
        expect(dom.el('look-hint').classList.contains('is-urgent')).toBe(true);
        // It can be stopped, and goes on from there.
        key('keydown', 'Escape');
        tick(30, 1 / 30);
        expect(walk()).toMatchObject({ phase: 'paused', opening: 'behind' });
        press('Resume');
        // (What the stage is told last is what is seen: whose hand the light
        // is in, and then how it leans. The other way about it never leaned.)
        const stage = main.__test__.stage();
        const told = [];
        for (const name of ['carry', 'setSway']) { const tell = stage[name]; stage[name] = (...to) => { told.push(name); return tell(...to); }; }
        tick(1, 1 / 30);
        expect(told).toEqual(['carry', 'setSway']);
        // They do not turn, and she is in front of them, WITH THE LIGHT UP TO
        // HER FACE. (It was on her chest.)
        on('face', 6);
        for (let i = 0; i < 40 && !walk().torch.on; i++) tick(1, 1 / 30);
        tick(3, 1 / 30);
        expect(walk().opening).toBe('face');
        expect(Math.abs(walk().torch.sway.x)).toBeGreaterThan(level + 0.05);
        // ONE SCREAM, and the black is in the middle of it, with NOTHING AFTER.
        expect(loud()).toEqual(['howl']);
        let before = [];
        for (let i = 0; i < 180 && walk().opening !== 'title'; i++) { before = walk().said; tick(1, 1 / 30); }
        tick(30, 1 / 30);
        expect(walk().opening).toBe('title');
        // THE STORM GOES ON UNDER IT (Steve, 2026-12-27).
        tick(3, 1 / 30);
        expect(main.getState().sound.bed.rain).toBeGreaterThan(0);
        expect(walk().said).toEqual(before);
        // Nor does she do two things at once, or anything else over her feet.
        const hers = before.filter((voice) => ['gasp', 'moan', 'sob', 'whisper', 'howl', 'breath'].includes(voice));
        expect(hers).toEqual(['sob', 'breath', 'howl']);
        expect(before).not.toContain('creak');
        // Nobody is told what they are looking at.
        expect([...captions].filter((words) => words && !/^(Footsteps|Breathing), /.test(words))).toEqual([]);
        expect(slate().classList.contains('hidden')).toBe(false);
        expect(slate().children.map((line) => line.textContent)).toEqual(['Five Lanterns', 'Light all five. Get back to the cabin.']);
        expect(dom.el('status-line').textContent).toContain('Light all five.');
        expect(walk().prompt).toBe('');
        on(null, 5);
        tick(1, 1 / 30);
        expect(slate().classList.contains('hidden')).toBe(true);
        expect(walk()).toMatchObject({ phase: 'playing', torch: { on: true }, figures: { her: 'away' }, closest: null });
        expect(walk().prompt).toMatch(/^Walk to the small light/);
        // THEY ARE FACING THE WAY THEY ARE GOING, whichever way they turned.
        const { me } = walk();
        key('keydown', 'KeyW');
        tick(30, 1 / 30);
        key('keyup', 'KeyW');
        const there = walk().me;
        const yaw = Math.atan2(there.x - me.x, me.z - there.z);
        expect(Math.abs(yaw - main.getState().view.yaw)).toBeLessThan(0.05);
        expect(walk().prompt).toMatch(/^Walk to the small light/);
        // And it is only for the first time.
        key('keydown', 'Escape');
        press('Start over');
        expect(walk()).toMatchObject({ phase: 'playing', opening: null, tries: 1 });
    }, 60000);

    test('SHE MOVES WHEN THEY LEAVE THE PAGE (2026-12-25): the tab says so, she is there when they are back, and nothing goes on until they do', async () => {
        const { card, press, walk } = await bootWalk();
        const named = dom.documentStub.title;
        press(BEGIN);
        tick(30, 1 / 30);
        const was = walk();
        expect(was.figures.her).toBe('away');
        hideTab(true);
        expect(walk()).toMatchObject({ phase: 'paused', away: true, figures: { her: 'coming' }, torch: { on: true } });
        // Not at once: they are to see it change.
        expect(dom.documentStub.title).toBe(named);
        jest.advanceTimersByTime(2500);
        expect(dom.documentStub.title).toBe('She moved');
        expect(main.getState().sound.held).toBe(true);
        hideTab(false);
        expect(dom.documentStub.title).toBe(named);
        expect(card.classList.contains('is-away')).toBe(true);
        expect(within(card, 'H2')[0].textContent).toBe('You looked away');
        expect(offered(card)).toEqual(['Keep playing']);
        // She breathes, and that is all.
        expect(main.getState().sound.held).toBe(false);
        tick(60, 1 / 30);
        const back = walk();
        expect(back).toMatchObject({ phase: 'paused', time: was.time, me: was.me });
        // (In front of them, in the light from the door. They have not gone out
        // of it yet, and she does not come in.)
        expect(back.gap).toBeLessThan(5);
        press('Keep playing');
        expect(walk()).toMatchObject({ phase: 'playing', away: false });
        tick(6, 1 / 30);
        expect(walk().time).toBeGreaterThan(was.time);
        expect(walk().walk).toBe('walking');
    }, 60000);

    test('FROM THE PAUSE AS WELL, which is how anybody with a mouse gets to another tab, and from nothing else', async () => {
        const { card, press, walk } = await bootWalk();
        const named = dom.documentStub.title;
        const leave = () => { hideTab(true); jest.advanceTimersByTime(2500); const { title } = dom.documentStub; hideTab(false); return title; };
        // Before it has begun there is nobody to look away from.
        expect(leave()).toBe(named);
        expect(card.classList.contains('is-opening')).toBe(true);
        press(BEGIN);
        tick(30, 1 / 30);
        key('keydown', 'Escape');
        const words = within(card, 'P').map((p) => p.textContent);
        expect(words).toContain('Everything out there has stopped, for as long as you stay on this page.');
        // Reading the settings, they had put it down.
        press('Settings');
        expect(leave()).toBe(named);
        expect(walk()).toMatchObject({ phase: 'paused', away: false, figures: { her: 'away' } });
        dom.el('settings-done-btn').click();
        expect(leave()).toBe('She moved');
        expect(walk()).toMatchObject({ phase: 'paused', away: true, figures: { her: 'coming' } });
        press('Keep playing');
        // The next pause is an ordinary one.
        key('keydown', 'Escape');
        expect(card.classList.contains('is-away')).toBe(false);
        expect(offered(card)).toEqual(expect.arrayContaining(['Resume', 'Start over', 'Settings']));
        // Back before the tab could say so, it never does.
        press('Resume');
        hideTab(true);
        hideTab(false);
        jest.advanceTimersByTime(5000);
        expect(dom.documentStub.title).toBe(named);
    }, 60000);

    test('HOW THEY LISTEN IS CHOSEN FROM THE PAUSE, which has it as it is', async () => {
        const { card, press } = await bootWalk();
        const inputs = Object.fromEntries(within(card, 'INPUT').map((input) => [input.value, input]));
        const chosen = () => Object.keys(inputs).filter((name) => inputs[name].checked);
        press('Begin without sound');
        tick(3, 1 / 30);
        expect(main.getState().sound.mode).toBe('none');
        key('keydown', 'Escape');
        expect(chosen()).toEqual(['none']);
        inputs.none.checked = false;
        inputs.headphones.checked = true;
        fire(inputs.headphones, 'change');
        press('Resume');
        expect(main.getState().sound.mode).toBe('headphones');
        key('keydown', 'KeyM');
        expect(main.getState().sound.mode).toBe('none');
        key('keydown', 'Escape');
        expect(chosen()).toEqual(['none']);
        press('Resume');
        key('keydown', 'KeyM');
        expect(main.getState().sound.mode).toBe('headphones');
    }, 60000);

    test('and standing about in the dark out there ends one way, with a card and another go', async () => {
        const { card, press, walk } = await bootWalk();
        press(BEGIN);
        const { me } = walk();
        key('keydown', 'KeyW');
        for (let i = 0; i < 1800 && walk().phase === 'playing'; i++) {
            if (Math.hypot(walk().me.x - me.x, walk().me.z - me.z) > 11) key('keyup', 'KeyW');
            tick(1, 1 / 20);
        }
        expect(walk().walk).toBe('caught');
        expect(walk().phase).toBe('ending');
        tick(80, 1 / 20);
        expect(walk().phase).toBe('over');
        expect(card.classList.contains('hidden')).toBe(false);
        expect(dom.el('veil').classList.contains('is-down')).toBe(true);
        // (Nothing was lit, so there is nothing to go on from.)
        press('Try again');
        expect(walk()).toMatchObject({ phase: 'playing', walk: 'walking', leg: 0, time: 0, tries: 2, figures: { her: 'away' } });
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
    }, 60000);

    /** Walk on until something ends it. */
    const until = (walk, seconds) => { for (let i = 0; i < seconds * 20 && walk().phase === 'playing'; i++) tick(1, 1 / 20); };

    test('STOPPING FOR THE ONE WITH NO EYES IS SEEN TO WORK: they are told it has stopped, then that they can walk on, and they can (Steve, 2026-12-24: "I don\'t know how to make it stop chasing me")', async () => {
        const { press, walk } = await bootWalk({ search: '?lanterns=3&seed=2&trip=first' });
        press(BEGIN);
        key('keydown', 'KeyW');
        // (They are told whose steps to listen for, and NOT TO STAND STILL
        // UNTIL IT IS NEAR, or nobody who does as they are told sees it come:
        // Steve, 2026-12-25.)
        const before = new Set();
        for (let i = 0; i < 1200 && walk().prompt !== 'Stand still.\nIt moves only when you do.'; i++) { tick(1, 1 / 20); before.add(walk().prompt); }
        before.delete('Stand still.\nIt moves only when you do.');
        expect([...before]).toContain('Listen for it.\nIt has no eyes. It moves only when you do.');
        expect([...before].join('\n')).not.toMatch(/stand still/i);
        expect(walk().gap).toBeLessThan(8.2);
        expect(walk()).toMatchObject({ phase: 'playing', prompt: 'Stand still.\nIt moves only when you do.' });
        // They do as they are told, for as long as it takes to be told more.
        key('keyup', 'KeyW');
        const said = [];
        for (let i = 0; i < 400 && said[said.length - 1] !== 'You can walk on.\nIt is leaving.'; i++) {
            tick(1, 1 / 20);
            if (walk().prompt && walk().prompt !== said[said.length - 1]) said.push(walk().prompt);
        }
        const stayed = said.indexOf('Stay still.\nIt has stopped, and it will leave.');
        expect(stayed).toBeGreaterThanOrEqual(0);
        expect(said[said.length - 1]).toBe('You can walk on.\nIt is leaving.');
        expect(said.length - 1).toBeGreaterThan(stayed);
        // AND THEN IT IS TRUE: ten steps on, it has not got them.
        key('keydown', 'KeyW');
        until(walk, 4);
        expect(walk().phase).toBe('playing');
        key('keyup', 'KeyW');
    }, 60000);

    test('TO BE CAUGHT COSTS THE WAY FROM THE LAST LANTERN: they are told whose rule it was, and go on from there, or begin again', async () => {
        const { card, press, walk } = await bootWalk({ search: '?lanterns=3&seed=2&trip=first' });
        const words = () => {
            const all = [];
            const read = (node) => { all.push(node.textContent || ''); (node.children || []).forEach(read); };
            read(card);
            return all.join('\n');
        };
        press(BEGIN);
        expect(walk().leg).toBe(3);
        // Straight on and never stopping, with something out there that
        // listens, and is slower than they are, and is in the way.
        // THEY ARE TOLD WHILE THERE IS STILL TIME, and not only on the card
        // (Steve took its rule for a light that was broken).
        key('keydown', 'KeyW');
        const said = new Set();
        for (let i = 0; i < 1200 && walk().phase === 'playing'; i++) {
            tick(1, 1 / 20);
            said.add(walk().prompt);
        }
        expect([...said]).toContain('Stand still.\nIt moves only when you do.');
        expect(walk()).toMatchObject({ walk: 'caught', by: 'blind', leg: 3 });
        // ITS OWN FEET AND THEIRS (2026-12-26).
        for (const voice of ['mine', 'stepBlind']) expect(walk().said).toContain(voice);
        // TWO OF ITS OWN.
        expect(walk().said.slice(-2).sort()).toEqual(['bellow', 'retch']);
        // IT IS ALL THERE IS TO SEE (Steve, 2026-12-26: "even larger / more
        // zoomed-in"), and most of that by the time they know what it is.
        tick(8, 1 / 20);
        expect(walk().larger).toBeGreaterThan(1.7);
        tick(14, 1 / 20);
        expect(walk().larger).toBeGreaterThan(1.95);
        expect(walk().larger).toBeLessThan(2.7);
        tick(58, 1 / 20);
        expect(walk().phase).toBe('over');
        expect(words()).toContain('It heard you');
        expect(words()).toContain('3 of 5 lanterns lit');
        press('Go on from the last lantern');
        expect(walk()).toMatchObject({ phase: 'playing', walk: 'walking', leg: 3, time: 0, tries: 2 });
        tick(1, 1 / 20);
        expect(walk().larger).toBe(1);
        expect(walk().spent).toBeGreaterThan(3);
        key('keydown', 'KeyW');
        until(walk, 60);
        tick(80, 1 / 20);
        press('Start over');
        expect(walk()).toMatchObject({ phase: 'playing', leg: 0, tries: 1, spent: 0 });
    }, 60000);

    test('WHAT THE TRAIL CAMERA SAW IS ONE PRESS FROM BEING CAUGHT, on a card of its own, and Done goes back (Steve, 2026-12-24: "sharing is our best bet for going viral")', async () => {
        const { card, press, walk } = await bootWalk({ search: '?lanterns=3&seed=2&trip=first' });
        const buttons = () => within(card, 'BUTTON').filter((b) => !b.classList.contains('hidden')).map((b) => b.textContent);
        press(BEGIN);
        // Nothing has happened yet, so there is nothing to see again.
        key('keydown', 'Escape');
        expect(walk()).toMatchObject({ phase: 'paused', closest: null });
        expect(buttons()).not.toContain('See your closest call');
        press('Resume');
        key('keydown', 'KeyW');
        for (let i = 0; i < 1200 && walk().phase === 'playing'; i++) tick(1, 1 / 20);
        key('keyup', 'KeyW');
        tick(80, 1 / 20);
        expect(walk()).toMatchObject({ phase: 'over', walk: 'caught', by: 'blind' });
        expect(buttons()).toContain('See what the trail camera saw');
        const { me, spent } = walk();
        press('See what the trail camera saw');
        expect([card.classList.contains('hidden'), dom.el('walk-share-card').classList.contains('hidden')]).toEqual([true, false]);
        for (let i = 0; i < 400 && !walk().share.busy; i++) await new Promise((go) => { setImmediate(go); });
        expect(walk().share).toMatchObject({ open: true, busy: true, kind: 'caught', line: 'It heard me with 3 lanterns lit.' });
        // (Caught within six seconds, the camera has all there is of it.)
        expect(walk().share.shots.slice(-4)).toEqual(['cam', 'face', 'black', 'slate']);
        // It plays out by itself, and the walk behind it does not move.
        for (let i = 0; i < 20 * 20 && walk().share.busy; i++) tick(1, 1 / 20);
        expect(walk().share.busy).toBe(false);
        expect(walk()).toMatchObject({ phase: 'over', me, spent });
        // (THE VIDEO HAS A STORM OF ITS OWN, and is not played over another.)
        tick(2, 1 / 20);
        expect(main.getState().sound.bed.rain).toBe(0);
        dom.el('walk-share-done-btn').click();
        expect([card.classList.contains('hidden'), dom.el('walk-share-card').classList.contains('hidden')]).toEqual([false, true]);
        expect(within(card, 'BUTTON').find((b) => b.textContent === 'See what the trail camera saw').focused).toBe(true);
        tick(2, 1 / 20);
        expect(main.getState().sound.bed.rain).toBeGreaterThan(0);
        // And on they go, seeing with their own eyes again.
        press('Go on from the last lantern');
        tick(3, 1 / 20);
        expect(walk()).toMatchObject({ phase: 'playing', leg: 3, share: { open: false, busy: false } });
    }, 60000);

    /** The way home from the fifth lantern: straight on for the door, turning
     *  only to keep it in front of them. Returns all that was asked of them. */
    const runHome = (walk, during = () => {}) => {
        const said = [walk().prompt];
        key('keydown', 'KeyW');
        let held = null;
        for (let i = 0; i < 1600 && walk().phase === 'playing'; i++) {
            const { me } = walk();
            const door = me.z > 0.3 ? { x: 0, z: 4 } : { x: 0, z: 0.85 };
            const off = Math.atan2(door.x - me.x, -(door.z - me.z)) - main.getState().view.yaw;
            const way = Math.atan2(Math.sin(off), Math.cos(off));
            const want = Math.abs(way) < 0.06 ? null : way > 0 ? 'ArrowRight' : 'ArrowLeft';
            if (want !== held) { if (held) key('keyup', held); if (want) key('keydown', want); held = want; }
            tick(1, 1 / 30);
            const { prompt } = walk();
            if (prompt && prompt !== said[said.length - 1]) said.push(prompt);
            during(walk());
        }
        if (held) key('keyup', held);
        key('keyup', 'KeyW');
        return said;
    };
    const wordsIn = (card) => {
        const all = [];
        const read = (node) => { all.push(node.textContent || ''); (node.children || []).forEach(read); };
        read(card);
        return all.join('\n');
    };

    test('SOMEBODY LAUGHS WITH NOBODY THERE (Steve, 2026-12-26), and it is written down: what it was, and which way', async () => {
        const { press, walk } = await bootWalk({ search: '?lanterns=2&seed=2' });
        press(BEGIN);
        const [written, heard, told] = [new Set(), new Set(), new Set()];
        // (Standing still, there is nobody on the way.)
        for (let i = 0; i < 20 * 80 && walk().phase === 'playing'; i++) {
            tick(1, 1 / 20);
            const { caption, said, figures } = walk();
            for (const voice of said) heard.add(voice);
            told.add(dom.el('status-line').textContent.trim());
            // (And somebody is standing out in the fog, shapes.js. WHAT IS IN THE
            // PICTURE IS NOT WRITTEN UNDER IT: it is said, for whoever cannot see it.)
            expect(caption || '').not.toMatch(/^Someone is/);
            const [, words] = /^(Giggling|Laughter|Whispering|Humming|Sobbing|Moaning), (behind you|to your left|to your right)$/.exec(caption || '') || [];
            if (!words) continue;
            written.add(words);
            expect(figures).toEqual({ her: 'away', smile: 'away', blind: 'away' });
        }
        expect(walk().shapes).toBeGreaterThan(0);
        expect([...told].filter((words) => /^Someone is (standing|walking)\b.*\bfog/.test(words)).length).toBeGreaterThan(0);
        expect([...written].sort()).toEqual(['Giggling', 'Humming', 'Laughter', 'Moaning', 'Sobbing', 'Whispering']);
        for (const voice of ['giggle', 'hum', 'whisper', 'sob', 'moan']) expect(heard).toContain(voice);
        for (const voice of ['cackle', 'wail', 'howl', 'breath']) expect(heard).not.toContain(voice);
    }, 60000);

    test('HOME IS NOT THE END OF IT: the run for the cabin, two of them outside of the door, the door shut, one in the room, and then black, and the card on it', async () => {
        const { card, press, walk } = await bootWalk({ search: '?lanterns=5&seed=23&trip=first' });
        const pinged = [];
        globalThis.Image = class { set src(url) { pinged.push(new URL(url, 'http://localhost/lanterns/').searchParams); } };
        press(BEGIN);
        const parts = new Set();
        const told = new Set();
        const said = runHome(walk, ({ last, torch }) => { parts.add(last); told.add(dom.el('status-line').textContent.trim()); if (last === 'run') expect(torch.on).toBe(false); });
        expect([...parts]).toEqual(['dark', 'behind', 'run']);
        // WHERE THE THREE OF THEM ARE is said, for whoever cannot see it.
        expect([...told]).toContain('Your flashlight dies. One of them is running behind you, and there is one on each side.');
        // ONE THING TO DO, on the last of it, and it is the opposite of all
        // the others.
        expect(said[said.length - 1]).toBe('Run to the cabin.\nNothing holds them back now.');
        // (Their own feet are on boards, by then.)
        tick(1, 1 / 20);
        expect(walk()).toMatchObject({ phase: 'ending', walk: 'home', figures: { her: 'watching', smile: 'watching', blind: 'away' } });
        // The run is the closest call there was, for the trail camera.
        tick(50, 1 / 20);
        expect(walk().closest).toMatchObject({ type: 'run' });
        expect(walk()).toMatchObject({ phase: 'ending', prompt: 'Look behind you.' });
        // Round they go, and stop at the first of them.
        const turnTo = (done) => {
            key('keydown', 'ArrowRight');
            for (let i = 0; i < 400 && !done(); i++) tick(1, 1 / 60);
            key('keyup', 'ArrowRight');
        };
        turnTo(() => walk().prompt === 'Count them.');
        expect(walk().prompt).toBe('Count them.');
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
        for (let i = 0; i < 100 && walk().end === 'look'; i++) tick(1, 1 / 20);
        // THE DOOR SHUTS ON THEM BY ITSELF, and there is nothing to be told.
        expect(walk()).toMatchObject({ end: 'shut', over: false, figures: { blind: 'away' } });
        for (let i = 0; i < 40 && !walk().said.includes('slam'); i++) tick(1, 1 / 20);
        expect(walk().caption).toBe('The door slams shut');
        expect(walk().figures).toEqual({ her: 'away', smile: 'away', blind: 'away' });
        expect(walk().fire).toBeGreaterThan(0.5);
        for (let i = 0; i < 100 && walk().end === 'shut'; i++) tick(1, 1 / 20);
        // THE FIRE GOES OUT (Steve, 2026-12-26: "the fire going out also nudges
        // the user to turn around"), with nobody in there yet, and they are told.
        expect(walk()).toMatchObject({ end: 'dark', over: false, figures: { blind: 'away' } });
        expect(walk().caption).toBe('The fire goes out');
        for (let i = 0; i < 100 && walk().fire > 0; i++) tick(1, 1 / 20);
        expect(walk()).toMatchObject({ end: 'dark', fire: 0, figures: { blind: 'away' } });
        for (let i = 0; i < 100 && walk().end === 'dark'; i++) tick(1, 1 / 20);
        expect(walk()).toMatchObject({ fire: 0, end: 'back', over: false, figures: { blind: 'watching' } });
        expect(walk().caption).toMatch(/^Breathing, behind you$/);
        turnTo(() => walk().end === 'face');
        expect(card.classList.contains('hidden')).toBe(true);
        // AND THEN THERE IS NOTHING, all at once, and only then a card.
        for (let i = 0; i < 60 && !walk().over; i++) tick(1, 1 / 20);
        expect(dom.el('veil').classList.contains('is-down')).toBe(true);
        expect(walk().phase).toBe('ending');
        // (A second of it, with an arrow held and nothing turned.)
        const { yaw } = main.getState().view;
        key('keydown', 'ArrowRight');
        tick(60, 1 / 60);
        key('keyup', 'ArrowRight');
        expect(main.getState().view.yaw).toBeCloseTo(yaw, 6);
        expect(walk().phase).toBe('ending');
        tick(40, 1 / 20);
        expect(walk().phase).toBe('over');
        expect(card.classList.contains('hidden')).toBe(false);
        expect(wordsIn(card)).toContain('You made it back');
        expect(wordsIn(card)).toContain('Two of them stopped at the door. The third was already inside.');
        // SOMEWHERE TO GO NEXT, by name, under what there is to do here (Steve,
        // 2026-12-28: Ember Titans).
        expect(onwardOn(card)).toEqual({ shown: true, goes: '/titan/' });
        expect(wordsIn(card)).toMatch(/Walk it again[\s\S]*Next on SceneXP\nEmber Titans\n[\s\S]*Back to SceneXP/);
        // AND THAT IS FOR THEM TO KNOW (Steve, 2026-12-26: "the share video spoils
        // the last jump scare at the end"). What they send ends as the door shuts.
        press('See what the trail camera saw');
        for (let i = 0; i < 400 && !walk().share.busy; i++) await new Promise((go) => { setImmediate(go); });
        expect(walk().share).toMatchObject({ kind: 'home', line: 'I lit all five lanterns.', shots: ['cam', 'saw', 'slate'] });
        const drawn = [];
        for (let i = 0; i < 20 * 20 && walk().share.busy; i++) {
            const { share: { shot, shown } } = walk();
            if (shot === 'saw') drawn.push(shown.join());
            // (Nor is anything to be heard of the fire.)
            expect(walk().caption).not.toBe('The fire goes out');
            tick(1, 1 / 20);
        }
        expect(walk().share.busy).toBe(false);
        expect(drawn.length).toBeGreaterThan(40);
        // The two of them outside, and then the door, and nobody.
        expect(drawn.filter((who, i) => who !== drawn[i - 1])).toEqual(['her,smile', '']);
        dom.el('walk-share-done-btn').click();
        press('Walk it again');
        // THE USAGE LOG (pings.js) has a walk that was won, once, and nobody's name on it.
        delete globalThis.Image;
        expect(pinged.map((one) => one.get('action'))).toEqual(['begin-run', 'run-ended', 'clip-start', 'play-again']);
        expect(['outcome', 'saved', 'kind'].map((name) => pinged[1].get(name))).toEqual(['won', '5', null]);
        expect(pinged[2].get('kind')).toBe('home');
        expect(walk()).toMatchObject({ phase: 'playing', leg: 0, tries: 1, spent: 0, over: false, last: null });
        // (And it is lit again.)
        expect(walk().fire).toBeGreaterThan(0.5);
        expect(dom.el('veil').classList.contains('is-down')).toBe(false);
    }, 60000);

    test('CAUGHT IN THE RUN, they are told the one rule of it, and not the rule of whoever it was', async () => {
        const { card, press, walk } = await bootWalk({ search: '?lanterns=5&seed=23&trip=first' });
        press(BEGIN);
        runHome(walk, ({ last }) => { if (last === 'run') key('keyup', 'KeyW'); });
        expect(walk()).toMatchObject({ walk: 'caught', last: 'run' });
        expect(onwardOn(card).shown).toBe(false);
        tick(80, 1 / 20);
        expect(wordsIn(card)).toContain('They caught up with you');
        expect(wordsIn(card)).toContain('Do not stop, and do not look back.');
        expect(wordsIn(card)).toContain('5 of 5 lanterns lit');
        press('Go on from the last lantern');
        expect(walk()).toMatchObject({ phase: 'playing', leg: 5, last: 'dark', tries: 2 });
    }, 60000);

    test('FOUND CLOSE, SHE SCREAMS EVERY TIME, ON THE PAGE (Steve, 2026-12-27: "Let\'s not have the game go silent"), with the storm going on over it', async () => {
        const { press, walk } = await bootWalk();
        press(BEGIN);
        const loud = () => walk().said.filter((voice) => ['wail', 'howl', 'drawn', 'broken'].includes(voice)).length;
        // She is right there whenever they have left the page. (Twice in a walk
        // there was not a sound, until the light went.)
        for (let times = 0; times < 14; times++) {
            hideTab(true);
            hideTab(false);
            press('Keep playing');
            tick(8, 1 / 30);
            expect(loud()).toBe(times + 1);
            expect(main.getState().sound.bed.rain).toBeGreaterThan(0);
            // (Until she may be loud again.)
            tick(56, 1 / 30);
        }
    }, 60000);

    test('THE STORM IS HEARD FROM BEGINNING TO END, ON THE PAGE (Steve, 2026-12-27: "let\'s just keep it rainy and windy throughout"): all the way to being caught, in the dark after that, and under the card', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=2&opening=off&lanterns=3' });
        press(BEGIN);
        key('keydown', 'KeyW');
        const heard = () => { const { rain, wind } = main.getState().sound.bed; return Math.min(rain, wind); };
        const phases = new Set();
        let least = Infinity;
        for (let i = 0; i < 3000 && walk().phase !== 'over'; i++) {
            tick(1, 1 / 30);
            phases.add(`${walk().phase} ${walk().walk}`);
            least = Math.min(least, heard());
            // (One of them, sooner or later: they only walk to the light, and
            // then stand there.)
            if (walk().leg > 3) key('keyup', 'KeyW');
        }
        key('keyup', 'KeyW');
        expect(walk()).toMatchObject({ phase: 'over', walk: 'caught' });
        expect(phases).toContain('ending caught');
        expect(least).toBeGreaterThan(0);
        const said = walk().said.length;
        const gusts = [];
        for (let i = 0; i < 900; i++) { tick(1, 1 / 30); least = Math.min(least, heard()); gusts.push(walk().sky.gust); }
        expect(least).toBeGreaterThan(0);
        // And it is a storm, not one moment of one: the wind gets up and drops.
        expect(Math.max(...gusts) - Math.min(...gusts)).toBeGreaterThan(0.3);
        // Nothing else is heard over the card.
        expect(walk().said).toHaveLength(said);
    }, 90000);

    test('THEIR OWN STEPS, ON THE PAGE (2026-12-26): one foot and then the other', async () => {
        const { press, walk } = await bootWalk();
        press(BEGIN);
        const { gaitOf } = await import('../www/lanterns/js/footfall.js');
        const { pan } = gaitOf(0, 1);
        const feet = () => dom.audio.nodes.filter((node) => node.kind === 'panner' && Math.abs(node.pan.value) === pan).map((node) => Math.sign(node.pan.value));
        key('keydown', 'KeyW');
        tick(90, 1 / 30);
        key('keyup', 'KeyW');
        const taken = walk().said.filter((voice) => ['mine', 'boards'].includes(voice)).length;
        expect(taken).toBeGreaterThan(3);
        expect(feet()).toHaveLength(taken);
        feet().forEach((side, i, all) => { if (i) expect(side).toBe(-all[i - 1]); });
        // ON THE BOARDS OF THE CABIN, and then never again out in the woods.
        const steps = walk().said.filter((voice) => ['mine', 'boards'].includes(voice));
        expect(steps[0]).toBe('boards');
        expect(steps.slice(steps.indexOf('mine'))).not.toContain('boards');
    }, 60000);

    test('ONE FOOTSTEP TOO MANY, ON THE PAGE (2026-12-25): they stop, and it is written down', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=2&opening=off&lanterns=1&trip=first' });
        press(BEGIN);
        key('keydown', 'KeyW');
        tick(80, 1 / 30);
        expect(walk().echoes).toBe(0);
        key('keyup', 'KeyW');
        for (let i = 0; i < 40 && !walk().echoes; i++) tick(1, 1 / 30);
        expect(walk().echoes).toBe(1);
        expect(walk().caption).toBe('A footstep, behind you');
    }, 60000);

    test('EVERY WALK IS ANOTHER ONE, ON THE PAGE (2026-12-26): caught, they go on on the same one, and to begin again is a new one, the other way round', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=2&opening=off' });
        press(BEGIN);
        const { hand, way } = walk().trip;
        // Out of the cabin and well on, and then only standing there.
        key('keydown', 'KeyW');
        tick(110, 1 / 20);
        key('keyup', 'KeyW');
        until(walk, 90);
        tick(80, 1 / 20);
        expect(walk()).toMatchObject({ phase: 'over', walk: 'caught', leg: 0 });
        press('Try again');
        expect(walk()).toMatchObject({ phase: 'playing', tries: 2, trip: { hand, way } });
        key('keydown', 'Escape');
        press('Start over');
        expect(walk()).toMatchObject({ phase: 'playing', tries: 1, trip: { hand: -hand } });
    }, 60000);

    test('A BREATH AND NOBODY THERE, ON THE PAGE (2026-12-26): it is written as hers is, and it is nobody\'s closest call', async () => {
        // (A seed with one on a later stretch, and somebody else after it.)
        const { press, walk } = await bootWalk({ search: '?seed=18&opening=off&lanterns=3' });
        press(BEGIN);
        expect(walk().trip.due[0]).toBe('her feint');
        key('keydown', 'KeyW');
        for (let i = 0; i < 400 && !walk().feint; i++) tick(1, 1 / 30);
        expect(walk().feint).toBe(true);
        expect(walk().figures.her).toBe('away');
        expect(walk().caption).toMatch(/^Breathing/);
        tick(3, 1 / 30);
        key('keyup', 'KeyW');
        // They only stand there. It is over, and there was nobody to see.
        for (let i = 0; i < 150 && walk().feint; i++) tick(1, 1 / 30);
        expect(walk().feint).toBe(false);
        expect(walk().closest).toBe(null);
    }, 60000);

    test('HER HAND OVER THE FLASHLIGHT, ON THE PAGE (2026-12-25): it is written down, and heard over the storm, and then they are to look behind them', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=2&opening=off&lanterns=2&trip=first' });
        press(BEGIN);
        expect(walk()).toMatchObject({ leg: 2, hand: null });
        key('keydown', 'KeyW');
        const on = (done, most = 300) => { for (let i = 0; i < most && !done(); i++) tick(1, 1 / 30); expect(done()).toBe(true); };
        on(() => walk().hand !== null);
        // (It is there to be seen, and is said for whoever cannot.)
        expect(dom.el('status-line').textContent).toBe('Fingers close over your flashlight');
        expect(walk().caption).not.toMatch(/finger/i);
        on(() => walk().hand === 3);
        expect(walk()).toMatchObject({ torch: { on: true }, figures: { her: 'reaching', smile: 'away' } });
        expect(walk().torch.cover).toBeGreaterThan(0.3);
        expect(walk().said.filter((voice) => voice === 'nail')).toHaveLength(3);
        expect(main.getState().sound.bed.rain).toBeGreaterThan(0);
        on(() => !walk().torch.on);
        expect(main.getState().sound.bed.rain).toBeGreaterThan(0);
        on(() => walk().torch.on);
        tick(1, 1 / 30);
        expect(walk().prompt).toBe('Look behind you.');
        expect(walk().caption).toBe('Breathing, behind you');
        key('keyup', 'KeyW');
        // The prompt goes as she is found.
        key('keydown', 'KeyB');
        key('keyup', 'KeyB');
        on(() => walk().prompt !== 'Look behind you.');
        expect(walk().phase).toBe('playing');
        // From the trail camera, it is the closest call there has been.
        on(() => walk().closest !== null);
        expect(walk().closest).toMatchObject({ type: 'hand', who: 'her' });
    }, 60000);

    test('THE STORM, ON THE PAGE (2026-12-25): it pours, she is in the lightning, and she screams when she is close', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=2&opening=off&lanterns=4&trip=first' });
        // (Nobody is flashed at who was not told.)
        press(BEGIN);
        expect(walk()).toMatchObject({ leg: 4, lightning: null, sky: { falls: false } });
        key('keydown', 'KeyW');
        const [captions, told, flashes] = [new Set(), [], []];
        const on = (done, most = 400) => {
            for (let i = 0; i < most && !done(); i++) {
                tick(1, 1 / 30);
                if (walk().caption) captions.add(walk().caption);
                const line = dom.el('status-line').textContent;
                if (told[told.length - 1] !== line) told.push(line);
                flashes.push(walk().sky.flash);
            }
            expect(done()).toBe(true);
        };
        on(() => walk().sky.falls);
        expect(captions).toContain('Heavy rain');
        on(() => walk().lightning !== null);
        const loud = () => walk().said.filter((voice) => ['wail', 'howl', 'drawn', 'broken'].includes(voice)).length;
        const before = loud();
        on(() => told.includes('Lightning. She is standing in front of you, a long way off'));
        expect(walk()).toMatchObject({ torch: { on: false }, figures: { her: 'shown' } });
        on(() => walk().sky.flash > 0.8, 6);
        expect(loud()).toBe(before);
        on(() => told.includes('Lightning. She is close'));
        tick(1, 1 / 30);
        expect(loud()).toBe(before + 1);
        on(() => told.includes('Lightning. She is not there'));
        expect(walk().figures.her).toBe('away');
        on(() => walk().lightning === null && walk().torch.on);
        expect(walk().phase).toBe('playing');
        expect(Math.max(...flashes)).toBeLessThanOrEqual(1);
        // (A long way off, and then overhead, twice.)
        expect(walk().said.filter((voice) => ['thunder', 'clap'].includes(voice)).slice(0, 3)).toEqual(['thunder', 'clap', 'clap']);
        // AND SHE BREATHES BEHIND THEM, with nobody else's feet written over it
        // though they are coming too, and all of the storm still going.
        on(() => walk().caption === 'Breathing, behind you' || walk().phase !== 'playing', 900);
        for (let i = 0; i < 40 && walk().phase === 'playing'; i++) {
            expect(walk().caption).toBe('Breathing, behind you');
            expect(walk().sky.rain).toBeGreaterThan(0.7);
            tick(1, 1 / 30);
        }
        key('keyup', 'KeyW');
    }, 90000);

    test('THE FLASHLIGHT STUTTERS, ON THE PAGE (2026-12-26): she is nearer each time it is back, and it is said where, and then there is nobody', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=5&opening=off&lanterns=1' });
        press(BEGIN);
        expect(walk().trip.due[0]).toBe('her glimpse');
        key('keydown', 'KeyW');
        const told = [];
        const loud = [];
        let [out, was] = [0, true];
        const heard = () => walk().said.filter((voice) => ['wail', 'howl', 'drawn', 'broken'].includes(voice)).length;
        for (let i = 0; i < 600 && told[told.length - 1] !== 'She is not there'; i++) {
            tick(1, 1 / 30);
            const line = dom.el('status-line').textContent;
            if (told[told.length - 1] !== line) {
                told.push(line);
                loud.push(heard());
            }
            if (was && !walk().torch.on) out += 1;
            was = walk().torch.on;
        }
        const from = told.indexOf('Your flashlight stutters. She is standing in front of you');
        expect(from).toBeGreaterThan(-1);
        expect(told.slice(from)).toEqual(['Your flashlight stutters. She is standing in front of you', 'She is closer', 'She is right in front of you', 'She is not there']);
        expect(out).toBe(4);
        // SHE SCREAMS WHEN SHE IS RIGHT THERE, and has not before that.
        expect(loud.slice(from).map((n) => n - loud[from])).toEqual([0, 0, 1, 1]);
        // And it was hers only to be seen in: whoever is due is still to come.
        expect(walk()).toMatchObject({ phase: 'playing', leg: 1, stutter: null, torch: { on: true }, figures: { her: 'away' } });
        key('keyup', 'KeyW');
    }, 60000);

    test('A SMALL SOUND IS NEVER READ OUT OVER WHAT MATTERS, for whoever plays by ear, however the dice fall', async () => {
        /** Every line read out on a stretch, and when, if its clicking is
         *  always written that can be. (On the page that is drawn.) */
        const readOut = async (search, seconds, stops = Infinity) => {
            const real = Math.random;
            Math.random = () => 0.1;
            try {
                const { press, walk } = await bootWalk({ search });
                press(BEGIN);
                key('keydown', 'KeyW');
                const lines = [];
                for (let i = 0; i < seconds * 30 && walk().phase === 'playing'; i++) {
                    if (i === Math.round(stops * 30)) key('keyup', 'KeyW');
                    tick(1, 1 / 30);
                    const line = dom.el('status-line').textContent;
                    if (!lines.length || lines[lines.length - 1].line !== line) lines.push({ line, at: i / 30 });
                }
                key('keyup', 'KeyW');
                return lines;
            } finally {
                Math.random = real;
            }
        };
        // In the storm, all three of these are heard out.
        const storm = await readOut('?seed=2&opening=off&lanterns=4&trip=first', 9.3);
        for (const line of ['Lightning. She is standing in front of you, a long way off', 'Lightning. She is close', 'Lightning. She is not there']) expect(storm.map((one) => one.line)).toContain(line);
        // And where there is nothing else to be read, it is.
        const alone = await readOut('?seed=1&opening=off&lanterns=3&trip=first', 14, 4.5);
        const clicksOf = (lines) => lines.map((one, i) => ({ ...one, i })).filter(({ line, i }) => i && line.startsWith('Clicking'));
        expect(clicksOf(alone).length).toBeGreaterThan(0);
        // Never sooner than what was there has been. (With nothing there, there
        // is nothing for it to be over.)
        for (const lines of [storm, alone]) for (const { at, i } of clicksOf(lines)) if (lines[i - 1].line) expect(at - lines[i - 1].at).toBeGreaterThan(1.1);
    }, 90000);

    test('LEAVES GO BY ON A GUST, ON THE PAGE (2026-12-25), with nobody near', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=2&opening=off&lanterns=1&trip=first' });
        press(BEGIN);
        const captions = new Set();
        let gusts = 0;
        // (Standing about, with nobody near: the wind is all there is.)
        const leaves = () => [...captions].some((words) => words.startsWith('Blowing leaves'));
        // (Only some gusts have any go by, so there is time for a dozen.)
        for (let i = 0; i < 3600 && !(leaves() && gusts > 0.5); i++) {
            tick(1, 1 / 30);
            if (walk().caption) captions.add(walk().caption);
            gusts = Math.max(gusts, walk().sky.gust);
            if (walk().phase !== 'playing') break;
        }
        expect(gusts).toBeGreaterThan(0.5);
        expect(leaves()).toBe(true);
        expect(walk().said).toContain('skitter');
        expect(walk().sky.leaves).toBeGreaterThan(0.5);
    }, 90000);

    test('A GUST GETS UP AS THE SMILE COMES NEAR, ON THE PAGE, and nothing is ever written of the rain stopping, for it does not', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=3&opening=off&lanterns=1&trip=first' });
        press(BEGIN);
        const captions = new Set();
        const seen = { near: 0, gust: 0, rain: 1 };
        key('keydown', 'KeyW');
        for (let i = 0; i < 600 && walk().phase === 'playing' && walk().leg === 1; i++) {
            tick(1, 1 / 30);
            if (walk().caption) captions.add(walk().caption);
            if (walk().figures.smile !== 'coming') continue;
            seen.near += 1;
            seen.gust = Math.max(seen.gust, walk().sky.gust);
            seen.rain = Math.min(seen.rain, walk().sky.rain);
        }
        key('keyup', 'KeyW');
        expect(seen.near).toBeGreaterThan(30);
        expect(seen.gust).toBeGreaterThan(0.8);
        expect(seen.rain).toBeGreaterThan(0.2);
        expect([...captions].filter((words) => /stops|raining again/.test(words))).toEqual([]);
    }, 60000);

    test('THE FOOTPRINTS, ON THE PAGE (2026-12-25): there for the way home, and said for whoever cannot see them', async () => {
        const { press, walk } = await bootWalk({ search: '?seed=23&opening=off&lanterns=5&trip=first' });
        press(BEGIN);
        expect(walk().prints).toBeGreaterThan(20);
        const told = new Set();
        key('keydown', 'KeyW');
        for (let i = 0; i < 900 && !told.has('There are bare footprints on the wet ground, going to the cabin') && walk().phase === 'playing'; i++) {
            tick(1, 1 / 30);
            told.add(dom.el('status-line').textContent);
        }
        expect(told).toContain('There are bare footprints on the wet ground, going to the cabin');
        // (IT IS STILL POURING, and that is not said over them.)
        expect(walk().sky.falls).toBe(true);
        expect([...told].filter((words) => /rain/i.test(words))).toEqual([]);
        key('keyup', 'KeyW');
        // There are none before that.
        const before = await bootWalk({ search: '?seed=2&opening=off&lanterns=3&trip=first' });
        before.press(BEGIN);
        expect(before.walk().prints).toBe(0);
    }, 90000);

    /** The walk's card, and what is on it. */
    const walkCard = () => dom.documentStub.body.children.find((node) => node.id === 'walk-card') || null;

    test('EVERY VISITOR GETS THE WALK (Steve, 2026-12-24), whatever their address asks for', async () => {
        for (const search of ['', '?seated', '?board&stats']) {
            await boot({ search });
            expect(main.getState()).toMatchObject({ phase: 'looking', card: null, stats: null, board: null });
            expect(main.getState().walk).toMatchObject({ phase: 'card', leg: 0, card: true });
            expect(walkCard().classList.contains('hidden')).toBe(false);
            expect(boardPanel()).toBe(null);
            expect(dom.el('load-status').textContent).toBe('Ready');
            expect(dom.el('loading-screen').classList.contains('hidden')).toBe(true);
        }
    }, 60000);

    test('a visitor\'s address cannot light the lanterns for them, or name the walk they get, and a local one can', async () => {
        await boot({ search: '?lanterns=4&seed=2&trip=first' });
        expect(main.getState().walk).toMatchObject({ leg: 0, torch: { on: true } });
        within(walkCard(), 'BUTTON').find((b) => b.textContent === BEGIN).click();
        expect(main.getState().walk).toMatchObject({ phase: 'playing', leg: 0 });
        await boot({ hostname: 'localhost', search: '?lanterns=4&seed=2' });
        within(walkCard(), 'BUTTON').find((b) => b.textContent === BEGIN).click();
        expect(main.getState().walk).toMatchObject({ phase: 'playing', leg: 4 });
    }, 60000);

    test('HOW TO PLAY, THE SETTINGS AND THE WAY HOME are on its card, before it begins and while it is stopped, and each goes back to it', async () => {
        const { card, press, walk } = await bootWalk();
        const hidden = (id) => dom.el(id).classList.contains('hidden');
        // (The one link there is to see. The other is for whoever made it back.)
        const [home, ...rest] = within(card, 'A').filter((one) => !one.parentNode.hidden);
        expect(rest).toHaveLength(0);
        expect(home.textContent).toBe('Back to SceneXP');
        expect(home.getAttribute('href')).toBe(CONFIG.site.home.path);
        const both = () => {
            for (const [words, id, done] of [['How to play', 'walk-help-card', 'walk-help-done-btn'], ['Settings', 'settings-card', 'settings-done-btn']]) {
                press(words);
                expect([id, hidden(id), card.classList.contains('hidden')]).toEqual([id, false, true]);
                expect(dom.el(done).focused).toBe(true);
                // Done goes back to it, and so does Escape.
                if (id === 'settings-card') key('keydown', 'Escape');
                else dom.el(done).click();
                expect([id, hidden(id), card.classList.contains('hidden')]).toEqual([id, true, false]);
                expect(within(card, 'BUTTON').find((b) => b.textContent === words).focused).toBe(true);
            }
        };
        both();
        press(BEGIN);
        key('keydown', 'Escape');
        expect(walk().phase).toBe('paused');
        both();
        expect(walk().phase).toBe('paused');
        // WHAT IS SET THERE IS SET: how bright it is, judged with the card
        // out of the way, and kept.
        press('Settings');
        dom.el('brightness').value = '1.5';
        fire(dom.el('brightness'), 'input');
        expect(dom.el('settings-card').classList.contains('is-checking')).toBe(true);
        fire(dom.el('brightness'), 'change');
        expect(main.getState().settings.brightness).toBe(1.5);
        jest.advanceTimersByTime(1500);
        expect(dom.el('settings-card').classList.contains('is-checking')).toBe(false);
        dom.el('settings-done-btn').click();
        press('Resume');
        expect(walk().phase).toBe('playing');
    }, 60000);

    test('A VISITOR HEARS NOTHING UNTIL THEY BEGIN: no audio context behind the card, and none at all for a walk begun with the sound off', async () => {
        await boot({ search: '?board&listen=headphones' });
        key('keydown', 'ArrowRight');
        tick(120);
        expect(dom.audio.contexts).toHaveLength(0);
        within(walkCard(), 'BUTTON').find((b) => b.textContent === 'Begin without sound').click();
        key('keydown', 'KeyW');
        tick(240);
        expect(main.getState().walk.phase).toBe('playing');
        expect(dom.audio.contexts).toHaveLength(0);
        expect(main.getState().sound).toMatchObject({ mode: 'none', on: false, built: false, level: 0 });
        expect(boardPanel()).toBe(null);
        expect(main.getState().board).toBe(null);
    }, 60000);
});

