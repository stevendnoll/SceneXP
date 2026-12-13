// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What is written over the night (www/nightmare/js/hud.js).
 *
 * Mostly about what it does NOT do: it writes nothing that has not changed
 * (so a screen reader is not read a line because a frame went by), it
 * minds no missing element, and it empties the status line after it has
 * spoken so the same words can be heard again later.
 */
import { installThree } from './helpers/three-stub.mjs';
import { installDom } from './helpers/dom-stub.mjs';

const H = await import('../www/nightmare/js/hud.js');

let dom;
let hud;
const el = (id) => dom.el(id);
const shown = (id) => !el(id).classList.contains('hidden');

beforeEach(() => {
    installThree();
    dom = installDom();
    hud = H.createHud(dom.documentStub);
});
afterEach(() => dom.uninstall());

describe('the whole of it', () => {
    test('shown for a night, and put away empty', () => {
        hud.show(true);
        expect(shown('night-hud')).toBe(true);
        hud.setPrompt('Now look away.');
        hud.setNotice('Your fire is out. Only your flashlight can stop them now.');
        hud.setFeed(0.5, { ready: true });
        hud.setClock('2:40 a.m.');
        hud.setCues({ glints: { behind: 0.8 }, caption: 'Leaves crunch, behind you.' });
        hud.show(false);
        expect(shown('night-hud')).toBe(false);
        expect(el('look-hint').textContent).toBe('');
        expect(shown('look-hint')).toBe(false);
        expect(el('notice').textContent).toBe('');
        expect(shown('notice')).toBe(false);
        expect(shown('feed-ring')).toBe(false);
        expect(shown('clock')).toBe(false);
        expect(el('clock').textContent).toBe('');
        expect(shown('caption')).toBe(false);
        expect(el('glint-behind').style.getPropertyValue('--nm-glint')).toBe('0.00');
        expect(el('act-btn').classList.contains('is-ready')).toBe(false);
    });

    test('a page with none of it does not throw', () => {
        const bare = H.createHud({ getElementById: () => null });
        expect(() => {
            bare.show(true);
            bare.setPrompt('Look back.');
            bare.setNotice('Your fire is low.');
            bare.setFeed(0.4, { ready: true, invite: true, spot: { x: 0.5, y: 0.7 } });
            bare.setClock('11:10 p.m.');
            bare.setCues({ glints: { left: 1 }, caption: 'A knock on wood, to your left.' });
            bare.say('The fire is out.');
            bare.update(5);
            bare.show(false);
        }).not.toThrow();
    });
});

describe('the one line', () => {
    test('it is shown with words and hidden without', () => {
        hud.setPrompt('Look back.');
        expect(el('look-hint').textContent).toBe('Look back.');
        expect(shown('look-hint')).toBe(true);
        hud.setPrompt('');
        expect(el('look-hint').textContent).toBe('');
        expect(shown('look-hint')).toBe(false);
        hud.setPrompt(null);
        expect(shown('look-hint')).toBe(false);
    });

    test('THE FIRE HAS A LINE OF ITS OWN, for the eye, and it is not the lesson\'s', () => {
        hud.setNotice('Your fire is low. Its light is shrinking, and they can come closer.');
        expect(el('notice').textContent).toBe('Your fire is low. Its light is shrinking, and they can come closer.');
        expect(shown('notice')).toBe(true);
        // The lesson's line is its own, and neither writes the other's.
        expect(el('look-hint').textContent).toBe('');
        hud.setPrompt('Look back.');
        expect(el('notice').textContent).toMatch(/^Your fire is low/);
        hud.setNotice('');
        expect(shown('notice')).toBe(false);
        expect(el('notice').textContent).toBe('');
        expect(el('look-hint').textContent).toBe('Look back.');
    });

    test('THE SAME WORDS ARE NOT WRITTEN AGAIN, so they are not read again', () => {
        hud.setPrompt('Now look away.');
        // Anything written since would be put back by a second write.
        el('look-hint').textContent = 'touched';
        hud.setPrompt('Now look away.');
        expect(el('look-hint').textContent).toBe('touched');
        hud.setPrompt('Look back.');
        expect(el('look-hint').textContent).toBe('Look back.');
    });
});

describe('the ring', () => {
    const ring = (name) => el('feed-ring').style.getPropertyValue(name);

    test('it shows while a log is on its way, and how far it has got is one property', () => {
        hud.setFeed(0);
        expect(shown('feed-ring')).toBe(false);
        hud.setFeed(0.25, { ready: true });
        expect(shown('feed-ring')).toBe(true);
        expect(ring('--nm-feed')).toBe('0.250');
        hud.setFeed(0.999, { ready: true });
        expect(ring('--nm-feed')).toBe('0.999');
        hud.setFeed(0, { ready: true });
        expect(shown('feed-ring')).toBe(false);
        // Held to its range.
        hud.setFeed(7, { ready: true });
        expect(ring('--nm-feed')).toBe('1.000');
        hud.setFeed(-1, { ready: true });
        expect(shown('feed-ring')).toBe(false);
    });

    // Steve, 2026-12-13: "could we have a little round progress bar that
    // appears so the user knows how long they need to hold".
    test('HOW LONG TO HOLD IS AN ARC THAT GOES ROUND ONCE: what is left of the circle undrawn, as one attribute', () => {
        const left = () => Number(el('feed-arc').getAttribute('stroke-dashoffset'));
        hud.setFeed(0, { invite: true });
        expect(left()).toBeCloseTo(H.ARC_ROUND, 1);
        hud.setFeed(0.25, { ready: true });
        expect(left()).toBeCloseTo(H.ARC_ROUND * 0.75, 1);
        hud.setFeed(0.5, { ready: true });
        expect(left()).toBeCloseTo(H.ARC_ROUND * 0.5, 1);
        hud.setFeed(1, { ready: true });
        expect(left()).toBe(0);
        // More of it drawn with every step, never less.
        let last = Infinity;
        for (let share = 0.05; share <= 1; share += 0.05) {
            hud.setFeed(share, { ready: true });
            expect(left()).toBeLessThan(last);
            last = left();
        }
        // And all of it undrawn again once the log is on.
        hud.setFeed(0, { invite: true });
        expect(left()).toBeCloseTo(H.ARC_ROUND, 1);
        // The circle it is drawn on has a radius of 36.
        expect(H.ARC_ROUND).toBeCloseTo(2 * Math.PI * 36, 1);
    });

    test('and a word under it says what to do, and then to keep doing it', () => {
        const words = { idle: 'Hold to add a log', filling: 'Keep holding' };
        const label = () => el('feed-label').textContent;
        hud.setFeed(0, { invite: true, words });
        expect(label()).toBe('Hold to add a log');
        hud.setFeed(0.1, { ready: true, words });
        expect(label()).toBe('Keep holding');
        hud.setFeed(0.9, { ready: true, words });
        expect(label()).toBe('Keep holding');
        // Not written again while it has not changed.
        el('feed-label').textContent = 'touched';
        hud.setFeed(0.95, { ready: true, words });
        expect(label()).toBe('touched');
        // Gone with the dial, and no word without words.
        hud.setFeed(0, { words });
        expect(shown('feed-ring')).toBe(false);
        expect(label()).toBe('');
        hud.setFeed(0, { invite: true });
        expect(label()).toBe('');
        // Put away with the rest.
        hud.show(true);
        hud.setFeed(0.5, { ready: true, words });
        expect(label()).toBe('Keep holding');
        hud.show(false);
        expect(label()).toBe('');
    });

    test('IT IS THERE BEFORE ANYTHING IS HELD: empty, as an offer, when a log can go on from this view', () => {
        // At N3 nothing showed until a hold had begun, so a hold that did
        // nothing showed nothing (Steve, 2026-12-13).
        hud.setFeed(0, { ready: true, invite: true, spot: { x: 0.5, y: 0.7 } });
        expect(shown('feed-ring')).toBe(true);
        expect(ring('--nm-feed')).toBe('0.000');
        expect(el('feed-ring').classList.contains('is-idle')).toBe(true);
        // Held, it fills, and is an offer no longer.
        hud.setFeed(0.3, { ready: true, invite: true, spot: { x: 0.5, y: 0.7 } });
        expect(el('feed-ring').classList.contains('is-idle')).toBe(false);
        // The view turned off the fire: the offer is withdrawn.
        hud.setFeed(0, { ready: false, invite: false });
        expect(shown('feed-ring')).toBe(false);
        expect(el('feed-ring').classList.contains('is-idle')).toBe(false);
    });

    test('IT SITS ON THE FIRE, wherever the fire is in the view, and never half off the screen', () => {
        hud.setFeed(0, { invite: true, spot: { x: 0.5, y: 0.75 } });
        expect(ring('--nm-ring-x')).toBe('50.00%');
        expect(ring('--nm-ring-y')).toBe('75.00%');
        // It follows the fire as the view turns.
        hud.setFeed(0, { invite: true, spot: { x: 0.31, y: 0.62 } });
        expect(ring('--nm-ring-x')).toBe('31.00%');
        expect(ring('--nm-ring-y')).toBe('62.00%');
        // A fire at the very edge, or off it, keeps its ring inside.
        hud.setFeed(0, { invite: true, spot: { x: 1.4, y: -0.2 } });
        expect(ring('--nm-ring-x')).toBe('94.00%');
        expect(ring('--nm-ring-y')).toBe('6.00%');
        // A move too small to see is not written.
        hud.setFeed(0, { invite: true, spot: { x: 0.4, y: 0.4 } });
        hud.setFeed(0, { invite: true, spot: { x: 0.4005, y: 0.4005 } });
        expect(ring('--nm-ring-x')).toBe('40.00%');
        // And with nowhere given it stays where it was.
        hud.setFeed(0.5, { ready: true });
        expect(ring('--nm-ring-x')).toBe('40.00%');
    });

    test('the thumb\'s button lights when the fire is in view to be fed', () => {
        hud.setFeed(0, { ready: true });
        expect(el('act-btn').classList.contains('is-ready')).toBe(true);
        hud.setFeed(0, { ready: false });
        expect(el('act-btn').classList.contains('is-ready')).toBe(false);
        hud.setFeed(0);
        expect(el('act-btn').classList.contains('is-ready')).toBe(false);
    });
});

describe('the hour', () => {
    test('it is shown with an hour and hidden without, and not written twice', () => {
        // (The page ships it hidden. The stub's elements have no classes.)
        hud.setClock('10:00 p.m.');
        expect(el('clock').textContent).toBe('10:00 p.m.');
        expect(shown('clock')).toBe(true);
        el('clock').textContent = 'touched';
        hud.setClock('10:00 p.m.');
        expect(el('clock').textContent).toBe('touched');
        hud.setClock('10:10 p.m.');
        expect(el('clock').textContent).toBe('10:10 p.m.');
        hud.setClock('');
        expect(shown('clock')).toBe(false);
    });

    test('the line under it is the night so far: one number, held to its range, written only when it moves', () => {
        const night = () => el('clock').style.getPropertyValue('--nm-night');
        hud.setClock('Dusk');
        expect(shown('clock')).toBe(true);
        expect(night()).toBe('0.000');
        hud.setClock('10:00 p.m.', 0);
        expect(night()).toBe('0.000');
        hud.setClock('2:00 a.m.', 0.5);
        expect(night()).toBe('0.500');
        // The same hour, a little later: the words are not written again
        // and the line still moves.
        el('clock').textContent = 'touched';
        hud.setClock('2:00 a.m.', 0.52);
        expect(el('clock').textContent).toBe('touched');
        expect(night()).toBe('0.520');
        hud.setClock('6:00 a.m.', 7);
        expect(night()).toBe('1.000');
        hud.setClock('10:00 p.m.', -1);
        expect(night()).toBe('0.000');
    });
});

describe('a sound, seen', () => {
    const glint = (side) => el(`glint-${side}`).style.getPropertyValue('--nm-glint');

    test('each side has its own glint, and its strength is one property', () => {
        hud.setCues({ glints: { ahead: 0, right: 0.4, behind: 1, left: 0 }, caption: '' });
        expect(glint('right')).toBe('0.40');
        expect(glint('behind')).toBe('1.00');
        expect(glint('left')).toBe('0.00');
        expect(glint('ahead')).toBe('0.00');
    });

    test('a glint is not redrawn for a change too small to see, and always goes fully out', () => {
        hud.setCues({ glints: { behind: 0.5 } });
        hud.setCues({ glints: { behind: 0.49 } });
        expect(glint('behind')).toBe('0.50');
        hud.setCues({ glints: { behind: 0.4 } });
        expect(glint('behind')).toBe('0.40');
        // Down to nearly nothing, and then nothing: the last step is taken.
        hud.setCues({ glints: { behind: 0.01 } });
        hud.setCues({ glints: { behind: 0 } });
        expect(glint('behind')).toBe('0.00');
    });

    test('the caption is the sound\'s words, shown while there are any', () => {
        hud.setCues({ glints: {}, caption: 'Leaves crunch, behind you.' });
        expect(el('caption').textContent).toBe('Leaves crunch, behind you.');
        expect(shown('caption')).toBe(true);
        hud.setCues({ glints: {}, caption: '' });
        expect(shown('caption')).toBe(false);
    });
});

describe('the status line', () => {
    test('it says what it is given, and is emptied a moment later', () => {
        hud.say('Night has fallen.');
        expect(el('status-line').textContent).toBe('Night has fallen.');
        expect(hud.status()).toBe('Night has fallen.');
        hud.update(H.STATUS_FOR - 0.1);
        expect(el('status-line').textContent).toBe('Night has fallen.');
        hud.update(0.2);
        expect(el('status-line').textContent).toBe('');
        expect(hud.status()).toBe('');
    });

    test('SO THE SAME WORDS, SAID AGAIN LATER, ARE A CHANGE A SCREEN READER HEARS', () => {
        hud.say('Leaves crunch, behind you.');
        hud.update(H.STATUS_FOR + 0.1);
        expect(el('status-line').textContent).toBe('');
        hud.say('Leaves crunch, behind you.');
        expect(el('status-line').textContent).toBe('Leaves crunch, behind you.');
    });

    test('nothing said is nothing written, and a frame with nothing to clear does nothing', () => {
        hud.say('');
        hud.say(null);
        expect(el('status-line').textContent).toBe('');
        el('status-line').textContent = 'touched';
        hud.update(10);
        expect(el('status-line').textContent).toBe('touched');
    });
});
