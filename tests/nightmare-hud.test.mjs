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
        expect(shown('hud')).toBe(true);
        hud.setPrompt('Now look away.');
        hud.setFeed(0.5, true);
        hud.setCues({ glints: { behind: 0.8 }, caption: 'Leaves crunch, behind you.' });
        hud.show(false);
        expect(shown('hud')).toBe(false);
        expect(el('look-hint').textContent).toBe('');
        expect(shown('look-hint')).toBe(false);
        expect(shown('feed-ring')).toBe(false);
        expect(shown('caption')).toBe(false);
        expect(el('glint-behind').style.getPropertyValue('--nm-glint')).toBe('0.00');
        expect(el('act-btn').classList.contains('is-ready')).toBe(false);
    });

    test('a page with none of it does not throw', () => {
        const bare = H.createHud({ getElementById: () => null });
        expect(() => {
            bare.show(true);
            bare.setPrompt('Look back.');
            bare.setFeed(0.4, true);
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
    test('it shows while a log is on its way, and how far it has got is one property', () => {
        hud.setFeed(0, false);
        expect(shown('feed-ring')).toBe(false);
        hud.setFeed(0.25, true);
        expect(shown('feed-ring')).toBe(true);
        expect(el('feed-ring').style.getPropertyValue('--nm-feed')).toBe('0.250');
        hud.setFeed(0.999, true);
        expect(el('feed-ring').style.getPropertyValue('--nm-feed')).toBe('0.999');
        hud.setFeed(0, true);
        expect(shown('feed-ring')).toBe(false);
        // Held to its range.
        hud.setFeed(7, true);
        expect(el('feed-ring').style.getPropertyValue('--nm-feed')).toBe('1.000');
        hud.setFeed(-1, true);
        expect(shown('feed-ring')).toBe(false);
    });

    test('the thumb\'s button lights when the fire is in view to be fed', () => {
        hud.setFeed(0, true);
        expect(el('act-btn').classList.contains('is-ready')).toBe(true);
        hud.setFeed(0, false);
        expect(el('act-btn').classList.contains('is-ready')).toBe(false);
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
        hud.say('Night has fallen. Your flashlight is on.');
        expect(el('status-line').textContent).toBe('Night has fallen. Your flashlight is on.');
        expect(hud.status()).toBe('Night has fallen. Your flashlight is on.');
        hud.update(H.STATUS_FOR - 0.1);
        expect(el('status-line').textContent).toBe('Night has fallen. Your flashlight is on.');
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
