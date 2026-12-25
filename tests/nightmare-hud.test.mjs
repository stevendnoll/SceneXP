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
        hud.setCues({ glints: { right: 0.8 }, caption: 'Leaves crunch, behind you.' });
        expect(el('glint-right').style.getPropertyValue('--nm-glint')).toBe('0.80');
        hud.setStare(0.6, { x: 0.4, y: 0.5 });
        hud.setThrow(true);
        hud.setFlares(2, { ready: true });
        hud.show(false);
        expect(shown('night-hud')).toBe(false);
        // What a visitor can do about them goes with the rest.
        expect(shown('stare-ring')).toBe(false);
        expect(Number(el('stare-arc').getAttribute('stroke-dashoffset'))).toBeCloseTo(H.ARC_ROUND, 1);
        expect(el('throw-btn').classList.contains('is-ready')).toBe(false);
        expect(shown('flares')).toBe(false);
        expect(el('flare-btn').classList.contains('is-ready')).toBe(false);
        expect(el('look-hint').textContent).toBe('');
        expect(shown('look-hint')).toBe(false);
        expect(el('notice').textContent).toBe('');
        expect(shown('notice')).toBe(false);
        expect(shown('feed-ring')).toBe(false);
        expect(shown('clock')).toBe(false);
        expect(el('clock').textContent).toBe('');
        expect(shown('caption')).toBe(false);
        expect(el('glint-right').style.getPropertyValue('--nm-glint')).toBe('0.00');
        expect(el('act-btn').classList.contains('is-ready')).toBe(false);
    });

    test('THE SOUND BUTTON KEEPS ITS NAME and says which way it is', () => {
        const button = el('sound-btn');
        hud.setSound(true);
        expect(button.getAttribute('aria-pressed')).toBe('true');
        expect(button.getAttribute('title')).toBe('Sound on (M)');
        hud.setSound(false);
        expect(button.getAttribute('aria-pressed')).toBe('false');
        expect(button.getAttribute('title')).toBe('Sound off (M)');
    });

    test('a page with none of it does not throw', () => {
        const bare = H.createHud({ getElementById: () => null });
        expect(() => {
            bare.show(true);
            bare.setPrompt('Look back.');
            bare.setNotice('Your fire is low.');
            bare.setFeed(0.4, { ready: true, invite: true, spot: { x: 0.5, y: 0.7 } });
            bare.setStare(0.4, { x: 0.5, y: 0.4 }, { words: { idle: 'Hold to burn', filling: 'Burning' }, held: true });
            bare.setShake(0.4, 'Shake it off.');
            bare.setShake(null);
            bare.setThrow(true);
            bare.setFlares(2, { ready: true });
            bare.setSound(true);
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

describe('STARING ONE DOWN: the ring on it (2026-12-13)', () => {
    const ring = (name) => el('stare-ring').style.getPropertyValue(name);
    const left = () => Number(el('stare-arc').getAttribute('stroke-dashoffset'));

    test('IT IS ON THE ONE BEING WORN DOWN, and there is no ring with nobody under the flashlight', () => {
        hud.setStare(0);
        expect(shown('stare-ring')).toBe(false);
        // Progress with nowhere to put it is still no ring.
        hud.setStare(0.5);
        expect(shown('stare-ring')).toBe(false);
        hud.setStare(0.5, null);
        expect(shown('stare-ring')).toBe(false);
        hud.setStare(0.1, { x: 0.62, y: 0.41 });
        expect(shown('stare-ring')).toBe(true);
        expect(ring('--nm-ring-x')).toBe('62.00%');
        expect(ring('--nm-ring-y')).toBe('41.00%');
        // It follows it as the view turns.
        hud.setStare(0.2, { x: 0.3, y: 0.44 });
        expect(ring('--nm-ring-x')).toBe('30.00%');
        expect(ring('--nm-ring-y')).toBe('44.00%');
        // One at the very edge of the frame keeps its ring inside it.
        hud.setStare(0.2, { x: -0.3, y: 1.2 });
        expect(ring('--nm-ring-x')).toBe('6.00%');
        expect(ring('--nm-ring-y')).toBe('94.00%');
        // A move too small to see is not written.
        hud.setStare(0.2, { x: 0.5, y: 0.5 });
        hud.setStare(0.2, { x: 0.5005, y: 0.5005 });
        expect(ring('--nm-ring-x')).toBe('50.00%');
        // The beam off it, the ring is gone, and it is the fire's ring's
        // own business where that one is.
        hud.setStare(0.2, null);
        expect(shown('stare-ring')).toBe(false);
        expect(el('feed-ring').style.getPropertyValue('--nm-ring-x')).toBe('');
    });

    test('HOW NEARLY IT HAS GIVEN UP IS AN ARC THAT GOES ROUND ONCE, as the fire\'s is, and it is drawn back as it recovers', () => {
        const spot = { x: 0.5, y: 0.5 };
        hud.setStare(0, spot);
        expect(left()).toBeCloseTo(H.ARC_ROUND, 1);
        hud.setStare(0.25, spot);
        expect(left()).toBeCloseTo(H.ARC_ROUND * 0.75, 1);
        hud.setStare(1, spot);
        expect(left()).toBe(0);
        let last = Infinity;
        for (let share = 0.05; share <= 1; share += 0.05) {
            hud.setStare(share, spot);
            expect(left()).toBeLessThan(last);
            last = left();
        }
        // Looked away from, it takes heart again, and the arc shows it.
        hud.setStare(0.4, spot);
        expect(left()).toBeCloseTo(H.ARC_ROUND * 0.6, 1);
        // Held to its range.
        hud.setStare(9, spot);
        expect(left()).toBe(0);
        hud.setStare(-2, spot);
        expect(left()).toBeCloseTo(H.ARC_ROUND, 1);
        // It is not the fire's arc.
        expect(el('feed-arc').getAttribute('stroke-dashoffset')).toBe(null);
    });

    test('the same arc is not written again, so a held stare does not write the page sixty times a second', () => {
        const spot = { x: 0.5, y: 0.5 };
        hud.setStare(0.5, spot);
        el('stare-arc').setAttribute('stroke-dashoffset', 'touched');
        el('stare-ring').style.setProperty('--nm-ring-x', 'touched');
        hud.setStare(0.5, spot);
        expect(el('stare-arc').getAttribute('stroke-dashoffset')).toBe('touched');
        expect(ring('--nm-ring-x')).toBe('touched');
    });
});

describe('BURNING ONE TAKES A HOLD, AND THE RING SAYS SO (2026-12-20, evening)', () => {
    // Until then the ring was on one the flashlight was wearing down, and
    // filled by itself. Now a hold burns it, so the ring is there BEFORE
    // anything is held, empty, with what to do under it, as the dial on
    // the fire is: main.js gives it `night.js` `ringed`.
    const WORDS = { idle: 'Hold to burn', filling: 'Burning' };
    const ring = () => el('stare-ring');
    const label = () => el('stare-label').textContent;

    test('EMPTY, IT IS AN OFFER: what to do is written under it, and it is marked as waiting', () => {
        hud.setStare(0, { x: 0.5, y: 0.4 }, { words: WORDS, held: false });
        expect(shown('stare-ring')).toBe(true);
        expect(label()).toBe('Hold to burn');
        expect(ring().classList.contains('is-idle')).toBe(true);
        // Held, it says to keep on, and is an offer no longer.
        hud.setStare(0.3, { x: 0.5, y: 0.4 }, { words: WORDS, held: true });
        expect(label()).toBe('Burning');
        expect(ring().classList.contains('is-idle')).toBe(false);
        // Let go part way, the offer again, with what is left of the arc.
        hud.setStare(0.2, { x: 0.5, y: 0.4 }, { words: WORDS, held: false });
        expect(label()).toBe('Hold to burn');
        expect(ring().classList.contains('is-idle')).toBe(true);
        expect(Number(el('stare-arc').getAttribute('stroke-dashoffset'))).toBeCloseTo(H.ARC_ROUND * 0.8, 1);
    });

    test('with nobody to burn there is no word and no offer, and a ring given no words has none', () => {
        hud.setStare(0.3, { x: 0.5, y: 0.4 }, { words: WORDS, held: true });
        hud.setStare(0, null, { words: WORDS, held: true });
        expect(shown('stare-ring')).toBe(false);
        expect(label()).toBe('');
        expect(ring().classList.contains('is-idle')).toBe(false);
        hud.setStare(0.3, { x: 0.5, y: 0.4 });
        expect(shown('stare-ring')).toBe(true);
        expect(label()).toBe('');
    });

    test('THE THUMB\'S BUTTON IS LIT WHILE A HOLD WOULD BURN ONE, held or not, and not otherwise', () => {
        const button = el('act-btn');
        expect(button.classList.contains('is-burning')).toBe(false);
        hud.setStare(0, { x: 0.5, y: 0.4 }, { words: WORDS });
        expect(button.classList.contains('is-burning')).toBe(true);
        hud.setStare(0.5, { x: 0.5, y: 0.4 }, { words: WORDS, held: true });
        expect(button.classList.contains('is-burning')).toBe(true);
        hud.setStare(0, null);
        expect(button.classList.contains('is-burning')).toBe(false);
        // It is not the fire's light on the same button: that one is its own.
        hud.setFeed(0, { ready: true });
        expect(button.classList.contains('is-ready')).toBe(true);
        expect(button.classList.contains('is-burning')).toBe(false);
    });

    test('the same word is not written again while a hold goes on', () => {
        hud.setStare(0.1, { x: 0.5, y: 0.4 }, { words: WORDS, held: true });
        const node = el('stare-label');
        let writes = 0;
        let text = node.textContent;
        Object.defineProperty(node, 'textContent', { get: () => text, set: (value) => { writes += 1; text = value; }, configurable: true });
        for (let i = 2; i < 40; i++) hud.setStare(i / 40, { x: 0.5, y: 0.4 }, { words: WORDS, held: true });
        expect(writes).toBe(0);
        hud.setStare(0.5, { x: 0.5, y: 0.4 }, { words: WORDS, held: false });
        expect(writes).toBe(1);
        expect(text).toBe('Hold to burn');
    });
});

describe('ONE OF THEM HAS HOLD OF THE VISITOR: what to do, and how nearly it is done (2026-12-20, evening)', () => {
    const wide = () => Number(el('shake-fill').getAttribute('width'));

    test('IT IS SHOWN WITH A NUMBER AND HIDDEN WITH NONE, and nought is a number: it is there from the first moment, empty', () => {
        hud.setShake(null);
        expect(shown('shake')).toBe(false);
        hud.setShake(0, 'Shake it off. Press Space, again and again.');
        expect(shown('shake')).toBe(true);
        expect(el('shake-words').textContent).toBe('Shake it off. Press Space, again and again.');
        expect(wide()).toBe(0);
        hud.setShake(0.5, 'Shake it off. Press Space, again and again.');
        expect(wide()).toBeCloseTo(H.SHAKE_WIDE / 2, 1);
        hud.setShake(null);
        expect(shown('shake')).toBe(false);
        hud.setShake(undefined);
        expect(shown('shake')).toBe(false);
    });

    test('THE BAR IS ONE ATTRIBUTE, held to its length, and it goes back as the thing does', () => {
        hud.setShake(0.25, 'x');
        expect(wide()).toBeCloseTo(H.SHAKE_WIDE * 0.25, 1);
        hud.setShake(4, 'x');
        expect(wide()).toBe(H.SHAKE_WIDE);
        hud.setShake(-2, 'x');
        expect(wide()).toBe(0);
        // Nothing of it is an inline style (the page's policy has none).
        expect(el('shake-fill').style.cssText || '').toBe('');
        expect(el('shake').style.cssText || '').toBe('');
    });

    test('THE NEXT ONE BEGINS EMPTY: a bar left part full by the last is not what the next is shown', () => {
        hud.setShake(0.8, 'x');
        hud.setShake(null);
        hud.setShake(0, 'x');
        expect(wide()).toBe(0);
        // And the same share again after a hide is written again.
        hud.setShake(0.8, 'x');
        hud.setShake(null);
        el('shake-fill').setAttribute('width', '3');
        hud.setShake(0.8, 'x');
        expect(wide()).toBeCloseTo(H.SHAKE_WIDE * 0.8, 1);
    });

    test('IT IS NOT PART OF THE HUD, which is put away for as long as it is shown', () => {
        hud.show(true);
        hud.setShake(0.3, 'x');
        hud.show(false);
        expect(shown('night-hud')).toBe(false);
        expect(shown('shake')).toBe(true);
    });
});

describe('THE THROW BUTTON (2026-12-13)', () => {
    test('it lights when a burning stick could be thrown this moment, as the other lights for a log', () => {
        const lit = () => el('throw-btn').classList.contains('is-ready');
        expect(lit()).toBe(false);
        hud.setThrow(true);
        expect(lit()).toBe(true);
        // It is its own light: the log's button is not lit by it.
        expect(el('act-btn').classList.contains('is-ready')).toBe(false);
        hud.setThrow(false);
        expect(lit()).toBe(false);
        hud.setThrow('yes');
        expect(lit()).toBe(true);
        hud.setThrow(undefined);
        expect(lit()).toBe(false);
        // And the log's does not light it.
        hud.setFeed(0, { ready: true });
        expect(lit()).toBe(false);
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

    test('the left and the right each have a glint, and its strength is one property', () => {
        hud.setCues({ glints: { right: 0.4, left: 1 }, caption: '' });
        expect(glint('right')).toBe('0.40');
        expect(glint('left')).toBe('1.00');
        hud.setCues({ glints: { right: 0, left: 0 }, caption: '' });
        expect(glint('right')).toBe('0.00');
        expect(glint('left')).toBe('0.00');
    });

    test('THERE IS NO GLINT ALONG THE TOP OR THE BOTTOM (Steve, 2026-12-20), whatever is asked for', () => {
        // A side that is not an edge is not looked for, so an old caller's
        // "behind" lights nothing and writes to nothing. (That the page has
        // no such element is tests/nightmare-init's.)
        hud.setCues({ glints: { right: 0, left: 0 }, caption: '' });
        hud.setCues({ glints: { behind: 1, ahead: 1 }, caption: '' });
        expect(glint('right')).toBe('0.00');
        expect(glint('left')).toBe('0.00');
        expect(glint('behind')).toBe('');
        expect(glint('ahead')).toBe('');
    });

    test('a glint is not redrawn for a change too small to see, and always goes fully out', () => {
        hud.setCues({ glints: { left: 0.5 } });
        hud.setCues({ glints: { left: 0.49 } });
        expect(glint('left')).toBe('0.50');
        hud.setCues({ glints: { left: 0.4 } });
        expect(glint('left')).toBe('0.40');
        // Down to nearly nothing, and then nothing: the last step is taken.
        hud.setCues({ glints: { left: 0.01 } });
        hud.setCues({ glints: { left: 0 } });
        expect(glint('left')).toBe('0.00');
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

describe('the flares left', () => {
    const marks = (id) => el(id).style.getPropertyValue('--nm-flares');
    const has = (name) => el('flare-btn').classList.contains(name);

    test('ONE MARK FOR EACH, in both places, and the thumb\'s button says how many in words', () => {
        hud.setFlares(3, { ready: true });
        expect(shown('flares')).toBe(true);
        for (const id of ['flares', 'flare-btn']) expect(marks(id)).toBe('3');
        expect(el('flare-btn').getAttribute('aria-label')).toBe('Light a flare, 3 left');
        expect(has('is-ready')).toBe(true);
        expect(has('is-spent')).toBe(false);
        // One burning: still two to come, and not this moment.
        hud.setFlares(2, { ready: false });
        for (const id of ['flares', 'flare-btn']) expect(marks(id)).toBe('2');
        expect(has('is-ready')).toBe(false);
        expect(has('is-spent')).toBe(false);
        hud.setFlares(0);
        for (const id of ['flares', 'flare-btn']) expect(marks(id)).toBe('0');
        expect(has('is-spent')).toBe(true);
        // None left is still a count. A night that never had any has none.
        expect(shown('flares')).toBe(true);
        hud.setFlares(null);
        expect(shown('flares')).toBe(false);
        expect(has('is-spent')).toBe(false);
    });

    test('a page that has never been told is not left showing a count', () => {
        const fresh = H.createHud({ getElementById: el });
        el('flares').classList.remove('hidden');
        fresh.setFlares(null);
        expect(shown('flares')).toBe(false);
    });
});

describe('WHAT TO DO IS LARGE AND WHY IS SMALLER (Steve, 2026-12-24: "it is too small and I don\'t always notice it")', () => {
    const line = () => el('look-hint');

    test('two lines: the second is its own, and is gone when there is only one', () => {
        hud.setPrompt('Keep your light on her.\nShe moves only in the dark.');
        const [why] = line().children;
        expect(why.className).toBe('nm-why');
        expect(why.textContent).toBe('She moves only in the dark.');
        expect(line().textContent).toContain('Keep your light on her.');
        hud.setPrompt('Get back to the fire.');
        expect(line().children).toHaveLength(0);
        expect(line().textContent).toBe('Get back to the fire.');
    });

    test('EACH NEW ONE ARRIVES, and one that is urgent says so and stops saying so', () => {
        const arrival = () => ['is-new', 'is-newer'].filter((name) => line().classList.contains(name));
        hud.setPrompt('Get back to the fire.');
        const first = arrival();
        expect(first).toHaveLength(1);
        expect(line().classList.contains('is-urgent')).toBe(false);
        hud.setPrompt('Stand still.\nIt moves only when you do.', { urgent: true });
        // (The other name of the same movement, or it would not play again.)
        expect(arrival()).toHaveLength(1);
        expect(arrival()).not.toEqual(first);
        expect(line().classList.contains('is-urgent')).toBe(true);
        hud.setPrompt('You can walk on.\nIt is leaving.');
        expect(line().classList.contains('is-urgent')).toBe(false);
    });
});
