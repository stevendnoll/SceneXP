// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * What is written over the view (www/nightmare/js/hud.js).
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
    test('shown for a walk, and put away empty', () => {
        hud.show(true);
        expect(shown('night-hud')).toBe(true);
        hud.setPrompt('Stand still.\nIt moves only when you do.', { urgent: true });
        hud.setFeed(0.5, { ready: true });
        hud.setCaption('Leaves crunch, behind you.');
        expect(shown('caption')).toBe(true);
        hud.show(false);
        expect(shown('night-hud')).toBe(false);
        expect(el('look-hint').textContent).toBe('');
        expect(shown('look-hint')).toBe(false);
        expect(el('look-hint').classList.contains('is-urgent')).toBe(false);
        expect(shown('feed-ring')).toBe(false);
        expect(Number(el('feed-arc').getAttribute('stroke-dashoffset'))).toBeCloseTo(H.ARC_ROUND, 1);
        expect(shown('caption')).toBe(false);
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
            bare.setFeed(0.4, { ready: true, invite: true, spot: { x: 0.5, y: 0.7 } });
            bare.setSound(true);
            bare.setCaption('A lantern creaks, to your left.');
            bare.say('The lantern is lit.');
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

    test('it shows while a lantern is being lit, and is held to its range', () => {
        const left = () => Number(el('feed-arc').getAttribute('stroke-dashoffset'));
        hud.setFeed(0);
        expect(shown('feed-ring')).toBe(false);
        hud.setFeed(0.25, { ready: true });
        expect(shown('feed-ring')).toBe(true);
        hud.setFeed(0, { ready: true });
        expect(shown('feed-ring')).toBe(false);
        hud.setFeed(7, { ready: true });
        expect(left()).toBe(0);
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
        // And all of it undrawn again once it is lit.
        hud.setFeed(0, { invite: true });
        expect(left()).toBeCloseTo(H.ARC_ROUND, 1);
        // The circle it is drawn on has a radius of 36.
        expect(H.ARC_ROUND).toBeCloseTo(2 * Math.PI * 36, 1);
    });

    test('and a word under it says what to do, and then to keep doing it', () => {
        const words = { idle: 'Hold to light it', filling: 'Keep holding' };
        const label = () => el('feed-label').textContent;
        hud.setFeed(0, { invite: true, words });
        expect(label()).toBe('Hold to light it');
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

    test('IT IS THERE BEFORE ANYTHING IS HELD: empty, as an offer, when it can be lit from this view', () => {
        // At N3 nothing showed until a hold had begun, so a hold that did
        // nothing showed nothing (Steve, 2026-12-13).
        hud.setFeed(0, { ready: true, invite: true, spot: { x: 0.5, y: 0.7 } });
        expect(shown('feed-ring')).toBe(true);
        expect(el('feed-ring').classList.contains('is-idle')).toBe(true);
        // Held, it fills, and is an offer no longer.
        hud.setFeed(0.3, { ready: true, invite: true, spot: { x: 0.5, y: 0.7 } });
        expect(el('feed-ring').classList.contains('is-idle')).toBe(false);
        // The view turned off the lantern: the offer is withdrawn.
        hud.setFeed(0, { ready: false, invite: false });
        expect(shown('feed-ring')).toBe(false);
        expect(el('feed-ring').classList.contains('is-idle')).toBe(false);
    });

    test('IT SITS ON THE LANTERN, wherever that is in the view, and never half off the screen', () => {
        hud.setFeed(0, { invite: true, spot: { x: 0.5, y: 0.75 } });
        expect(ring('--nm-ring-x')).toBe('50.00%');
        expect(ring('--nm-ring-y')).toBe('75.00%');
        // It follows it as the view turns.
        hud.setFeed(0, { invite: true, spot: { x: 0.31, y: 0.62 } });
        expect(ring('--nm-ring-x')).toBe('31.00%');
        expect(ring('--nm-ring-y')).toBe('62.00%');
        // One at the very edge, or off it, keeps its ring inside.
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

    test('the thumb\'s button lights when a hold would light it', () => {
        hud.setFeed(0, { ready: true });
        expect(el('act-btn').classList.contains('is-ready')).toBe(true);
        hud.setFeed(0, { ready: false });
        expect(el('act-btn').classList.contains('is-ready')).toBe(false);
        hud.setFeed(0);
        expect(el('act-btn').classList.contains('is-ready')).toBe(false);
    });
});

describe('what is heard, in words', () => {
    test('shown while there are any, and the same words are not written again', () => {
        hud.setCaption('Leaves crunch, behind you.');
        expect(el('caption').textContent).toBe('Leaves crunch, behind you.');
        expect(shown('caption')).toBe(true);
        el('caption').textContent = 'touched';
        hud.setCaption('Leaves crunch, behind you.');
        expect(el('caption').textContent).toBe('touched');
        hud.setCaption('');
        expect(shown('caption')).toBe(false);
    });
});

describe('the status line', () => {
    test('it says what it is given, and is emptied a moment later', () => {
        hud.say('The lantern is lit.');
        expect(el('status-line').textContent).toBe('The lantern is lit.');
        hud.update(H.STATUS_FOR - 0.1);
        expect(el('status-line').textContent).toBe('The lantern is lit.');
        hud.update(0.2);
        expect(el('status-line').textContent).toBe('');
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
