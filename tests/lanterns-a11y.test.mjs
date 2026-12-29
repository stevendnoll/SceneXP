// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * THE ACCESSIBILITY SWEEP OF FIVE LANTERNS (specs/nightmare TASKS N9,
 * 2026-12-28): what a screenshot cannot show. In the manner of
 * tests/titan-a11y.
 *
 *  - THE PAGE: one heading, a named view, every control named by the words on
 *    it, every card a dialog that says its own words, and THE LINES THAT ARE
 *    READ OUT NEVER HIDDEN. (What to do next was on one that was hidden until
 *    it spoke, which most screen readers pass over in silence.)
 *  - THE KEYS ALONE, on the booted page: a key goes to whatever has the focus,
 *    as it does in a browser. From the first button, through the settings and
 *    back, to a lantern lit, with the sound turned off on the way. The way home
 *    by keys is tests/lanterns-init.
 *  - WHAT IS HEARD of it, which is every word there is to be seen.
 *  - CONTRAST, read out of the stylesheets: every word over the view, on white
 *    (lightning, on fog) and on black.
 */
import { jest } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';
import { installFakeAudio } from './helpers/fake-audio.mjs';
import { rememberWhatIsMade } from './helpers/lanterns-remember.mjs';

await rememberWhatIsMade(jest);
const { keyOf, zoomKeyOf } = await import('../www/lanterns/js/look.js');

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
/** The page as a visitor with JavaScript has it. */
const LIVE = read('www/lanterns/index.html').replace(/<noscript>[\s\S]*?<\/noscript>/g, '').replace(/<!--[\s\S]*?-->/g, '');
const wordsOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const attr = (tag, name) => (tag.match(new RegExp(`\\s${name}="([^"]*)"`)) || [])[1] ?? null;
const tags = (pattern) => [...LIVE.matchAll(pattern)].map((m) => m[0]);

describe('THE PAGE, as a screen reader and a keyboard find it', () => {
    test('one heading, a view with a name, and a page that can be made larger', () => {
        expect(tags(/<h1[^>]*>[^<]*<\/h1>/g)).toEqual(['<h1 class="sr-only">Five Lanterns</h1>']);
        const [canvas] = tags(/<canvas[^>]*>/g);
        expect(attr(canvas, 'role')).toBe('img');
        expect(attr(canvas, 'aria-label').length).toBeGreaterThan(20);
        expect(LIVE.match(/<meta name="viewport"[^>]*>/)[0]).not.toMatch(/user-scalable|maximum-scale/);
    });

    test('A LINE THAT IS READ OUT IS ALWAYS THERE: none of them starts hidden, and none is inside of the HUD, which does', () => {
        const lines = tags(/<\w+[^>]*aria-live="[^"]*"[^>]*>/g);
        expect(lines.map((line) => attr(line, 'id'))).toEqual(['load-status', 'hint-line', 'status-line', 'walk-share-status']);
        for (const line of lines) {
            expect([line, attr(line, 'role'), attr(line, 'aria-live')]).toEqual([line, 'status', 'polite']);
            expect([line, /\bhidden\b/.test(attr(line, 'class') || '')]).toEqual([line, false]);
        }
        const hud = LIVE.slice(LIVE.indexOf('<div id="night-hud"'), LIVE.indexOf('<p id="look-hint"'));
        expect(hud).toContain('id="caption"');
        expect(hud).not.toContain('aria-live');
        // And what is only the same words over the view is not read as well.
        for (const id of ['look-hint', 'caption', 'feed-ring']) expect([id, attr(LIVE.match(new RegExp(`<\\w+ id="${id}"[^>]*>`))[0], 'aria-hidden')]).toEqual([id, 'true']);
    });

    test('EVERY CONTROL HAS A NAME, AND IT BEGINS WITH THE WORDS ON IT (WCAG 2.5.3), so it can be asked for by what it says', () => {
        const buttons = tags(/<button\b[^>]*>[\s\S]*?<\/button>/g);
        expect(buttons.length).toBeGreaterThanOrEqual(9);
        for (const button of buttons) {
            const open = button.match(/^<button[^>]*>/)[0];
            const shown = wordsOf(button);
            const name = attr(open, 'aria-label') || shown;
            expect([attr(open, 'id'), name.length > 1, name.toLowerCase().startsWith(shown.toLowerCase())]).toEqual([attr(open, 'id'), true, true]);
        }
        for (const input of tags(/<input\b[^>]*>/g)) {
            const id = attr(input, 'id');
            const named = LIVE.includes(`<label for="${id}"`) || new RegExp(`<label[^>]*><input id="${id}"[^>]*><span>[^<]+</span></label>`).test(LIVE);
            expect([id, named]).toEqual([id, true]);
        }
    });

    test('each card is a dialog, named by its own heading', () => {
        const cards = tags(/<div[^>]*role="dialog"[^>]*>/g);
        expect(cards).toHaveLength(3);
        for (const card of cards) {
            expect([card, attr(card, 'aria-modal'), new RegExp(`<h2 id="${attr(card, 'aria-labelledby')}"`).test(LIVE)]).toEqual([card, 'true', true]);
            const words = attr(card, 'aria-describedby');
            if (words) expect(LIVE).toContain(`id="${words}"`);
        }
    });

    test('EVERYTHING THERE IS TO DO HAS A KEY, and How to play says which', () => {
        const card = wordsOf(LIVE.match(/<dl class="nm-keys nm-for-keys">[\s\S]*?<\/dl>/)[0]);
        expect(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].map(keyOf)).toEqual(['left', 'right', 'up', 'down', 'act']);
        expect(['Equal', 'Minus'].map(zoomKeyOf)).toEqual([1, -1]);
        for (const words of ['Walk W, A, S and D', 'the arrow keys', 'or Space', 'Look behind B', 'plus and minus keys', 'M turns it off or on', 'Pause Escape']) {
            expect([words, card.includes(words)]).toEqual([words, true]);
        }
    });
});

describe('BY THE KEYS ALONE, on the booted page', () => {
    let dom;
    let main;
    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        if (main) main.__test__.dispose();
        main = null;
        jest.clearAllTimers();
        jest.useRealTimers();
        if (dom) dom.uninstall();
        dom = null;
    });

    async function boot(search = '?seed=2&opening=off&trip=first') {
        installThree();
        dom = installDom();
        installFakeAudio(dom.windowStub);
        Object.assign(dom.windowStub.location, { hostname: 'localhost', search });
        dom.windowStub.matchMedia = (media) => ({ media, matches: false });
        jest.resetModules();
        main = await import('../www/lanterns/js/main.js');
        await flushAsync(40);
        for (let i = 0; i < 800 && main.getState().phase === 'loading'; i++) await new Promise((go) => { setImmediate(go); });
    }
    const S = () => main.getState().walk;
    /** What has the focus. (The stub remembers the last to have had it.) */
    const focused = () => { const now = dom.documentStub.activeElement; return now && now.focused ? now : dom.documentStub.body; };
    const key = (type, code) => fire(dom.documentStub, type, { code, key: code, target: focused() });
    const tick = (frames = 1) => { for (let i = 0; i < frames; i++) main.frame(1 / 30); };
    /** Tab to a button and press it: `click` is what a browser makes of Enter. */
    const press = (button) => { button.focus(); button.click(); };
    const card = () => dom.documentStub.body.children.find((node) => node.id === 'walk-card');
    const within = (node, id, out = []) => { for (const one of node.children || []) { if (id(one)) out.push(one); within(one, id, out); } return out; };
    const button = (words) => within(card(), (one) => one.tagName === 'BUTTON' && one.textContent === words)[0];
    const heard = () => dom.el('hint-line').textContent;
    const said = () => dom.el('status-line').textContent;
    /** The arrows, held toward `at`, until `done` or somebody has them. With
     *  `walking`, W as well. */
    function headFor(at, done, walking = false) {
        if (walking) key('keydown', 'KeyW');
        let held = null;
        for (let i = 0; i < 900 && !done() && S().phase === 'playing'; i++) {
            const { me } = S();
            const off = Math.atan2(at.x - me.x, -(at.z - me.z)) - main.getState().view.yaw;
            const way = Math.atan2(Math.sin(off), Math.cos(off));
            const want = Math.abs(way) < 0.06 ? null : way > 0 ? 'ArrowRight' : 'ArrowLeft';
            if (want !== held) { if (held) key('keyup', held); if (want) key('keydown', want); held = want; }
            tick();
        }
        if (held) key('keyup', held);
        if (walking) key('keyup', 'KeyW');
        expect([S().phase, done()]).toEqual(['playing', true]);
    }

    test('A LANTERN IS LIT WITH NOTHING BUT KEYS, from the first button: walked to, with the sound turned off by its own button on the way, which does not keep Space, and B for her when she breathes behind them', async () => {
        await boot();
        expect(focused()).toBe(button('Turn on your flashlight'));
        press(focused());
        expect(S().phase).toBe('playing');
        expect(focused()).toBe(dom.documentStub.body);
        tick(3);
        const { lantern } = main.__test__.inside().walk();
        headFor(lantern, () => Math.hypot(S().me.x - lantern.x, S().me.z - lantern.z) < 4, true);
        press(dom.el('sound-btn'));
        expect(dom.el('sound-btn').getAttribute('aria-pressed')).toBe('false');
        expect(said()).toBe('Sound off');
        expect(focused()).toBe(dom.documentStub.body);
        key('keydown', 'KeyM');
        expect(said()).toBe('Sound on');
        headFor(lantern, () => lantern.ready, true);
        // She comes while they stand at it, and breathes. B, and the arrows to
        // find her, and the light on her until she has gone. Then back to it.
        const { her } = main.__test__.inside().walk().figures;
        let turns = 0;
        key('keydown', 'Space');
        for (let i = 0; i < 300 && !lantern.lit && turns < 4; i++) {
            if (her.mode === 'coming' && her.breath !== null) {
                turns += 1;
                key('keydown', 'KeyB');
                key('keyup', 'KeyB');
                headFor(her, () => her.mode !== 'coming');
                headFor(lantern, () => lantern.ready);
            }
            tick();
        }
        key('keyup', 'Space');
        expect(turns).toBeGreaterThan(0);
        expect([S().phase, lantern.lit]).toEqual(['playing', true]);
        expect(said()).toMatch(/^The lantern is lit/);
    }, 60000);

    test.each([['begun without sound', 'Begin without sound', false], ['started over', 'Start over', true]])('%s, IT CAN BE WALKED: the button that did it lets go of the keys', async (_, words, paused) => {
        await boot();
        if (paused) {
            press(focused());
            tick(2);
            key('keydown', 'Escape');
        }
        press(button(words));
        expect(S().phase).toBe('playing');
        expect(focused()).toBe(dom.documentStub.body);
        const { x, z } = S().me;
        key('keydown', 'KeyW');
        tick(30);
        expect(Math.hypot(S().me.x - x, S().me.z - z)).toBeGreaterThan(1);
    }, 60000);

    test('PAUSED, AND THROUGH EACH CARD AND BACK: the focus is on the way out of it, and then on the button that opened it, by Done and by Escape', async () => {
        await boot();
        press(focused());
        tick(3);
        key('keydown', 'Escape');
        expect(S().phase).toBe('paused');
        expect(focused()).toBe(button('Resume'));
        for (const [words, done] of [['Settings', 'settings-done-btn'], ['How to play', 'walk-help-done-btn']]) {
            for (const leave of [() => focused().click(), () => key('keydown', 'Escape')]) {
                press(button(words));
                expect([words, focused()]).toEqual([words, dom.el(done)]);
                leave();
                expect([words, focused() === button(words), S().phase]).toEqual([words, true, 'paused']);
            }
        }
        press(button('Resume'));
        expect([S().phase, focused()]).toEqual(['playing', dom.documentStub.body]);
    }, 60000);

    test('WHAT THE CARD SAYS AS IT OPENS is how many are lit, and then its words', async () => {
        await boot();
        const words = card().getAttribute('aria-describedby').split(' ').map((id) => within(card(), (one) => one.id === id)[0]);
        expect(words.map((one) => one.className.split(' ')[0])).toEqual(['nm-eyebrow', 'nm-premise']);
        expect(card().getAttribute('aria-labelledby')).toBe(within(card(), (one) => one.tagName === 'H2')[0].id);
    }, 60000);

    test('WHATEVER THERE IS TO DO IS SAID AS IT IS SHOWN, both lines of it, and is gone when that is', async () => {
        await boot();
        press(focused());
        const both = new Set();
        for (let i = 0; i < 30 * 16; i++) {
            tick();
            const { prompt } = S();
            expect(heard()).toBe(prompt.replace('\n', ' '));
            both.add(heard());
        }
        expect([...both][0]).toBe('Walk to the small light. W, A, S and D walk. The mouse or the arrow keys look.');
        expect(both.size).toBeGreaterThan(2);
        key('keydown', 'Escape');
        expect(heard()).toBe('');
    }, 60000);

    test('EVERY SLIDER SAYS ITS PERCENT, as it opens and as it is moved, and not the fraction it holds', async () => {
        await boot();
        press(button('Settings'));
        for (const [id, value, words] of [['brightness', '1.35', '135%'], ['volume', '0.55', '55%'], ['look-speed', '1.4', '140%']]) {
            const slider = dom.el(id);
            expect([id, slider.getAttribute('aria-valuetext')]).toEqual([id, `${Math.round(Number(slider.value) * 100)}%`]);
            slider.value = value;
            fire(slider, 'input');
            expect([id, slider.getAttribute('aria-valuetext')]).toEqual([id, words]);
        }
    }, 60000);
});

// ---- Contrast -----------------------------------------------------------------

/** A stylesheet's rules, without its comments, its @media and its @keyframes. */
function rulesOf(text) {
    let s = text.replace(/\/\*[\s\S]*?\*\//g, '');
    for (let at = s.search(/@(media|keyframes)/); at >= 0; at = s.search(/@(media|keyframes)/)) {
        let [depth, i] = [0, s.indexOf('{', at)];
        for (; i < s.length; i++) {
            if (s[i] === '{') depth += 1;
            if (s[i] === '}' && --depth === 0) break;
        }
        s = s.slice(0, at) + s.slice(i + 1);
    }
    return [...s.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
        selectors: m[1].split(',').map((one) => one.trim()),
        decls: Object.fromEntries(m[2].split(';').map((d) => d.split(/:(.*)/s).map((v) => v && v.trim())).filter((d) => d[0] && d[1]))
    }));
}

describe('CONTRAST, read out of the stylesheets: 4.5 to 1 on pure white and on pure black', () => {
    const RULES = rulesOf(read('www/lanterns/css/experience.css'));
    const TOKENS = {};
    const theme = (LIVE.match(/data-ui-theme="(\w+)"/) || [])[1];
    for (const { selectors, decls } of [...rulesOf(read('www/shared/css/styles-1.0.0.css')).filter((r) => r.selectors.some((one) => one === ':root' || (theme && one === `[data-ui-theme="${theme}"]`))), ...RULES.filter((r) => r.selectors.includes(':root'))]) {
        if (selectors.length) for (const [name, value] of Object.entries(decls)) if (name.startsWith('--')) TOKENS[name] = value;
    }
    const declOf = (selector, prop) => {
        let value = RULES.filter((r) => r.selectors.includes(selector) && r.decls[prop]).map((r) => r.decls[prop]).pop() || null;
        for (let i = 0; value && i < 5; i++) value = value.replace(/var\((--[\w-]+)\)/g, (_, name) => TOKENS[name]);
        return value;
    };
    /** The first color in it that is anything at all, as [r, g, b, a]. (A line
     *  over the view fades at its ends, past where its words begin.) */
    const colorOf = (value) => {
        for (const [one] of value.matchAll(/#[0-9a-f]{6}|#[0-9a-f]{3}|rgba?\([^)]*\)/gi)) {
            const n = one[0] === '#' ? (one.length === 4 ? [...one.slice(1)].map((c) => parseInt(c + c, 16)) : [1, 3, 5].map((i) => parseInt(one.slice(i, i + 2), 16))) : one.match(/[\d.]+/g).map(Number);
            const color = [n[0], n[1], n[2], n.length > 3 ? n[3] : 1];
            if (color[3] > 0) return color;
        }
        throw new Error(`no color in ${value}`);
    };
    const over = (top, under) => under.map((v, i) => top[i] * top[3] + v * (1 - top[3]));
    const lum = (color) => color.slice(0, 3).map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

    const CARD = ['.nm-card', '.nm-dialog'];
    test.each([
        ['what to do', '.nm-hint', ['.nm-hint']],
        ['why', '.nm-why', ['.nm-hint']],
        ['what to do now', '.nm-hint.is-urgent', ['.nm-hint']],
        ['a sound in words', '.nm-caption', ['.nm-caption']],
        ['how to light it', '.nm-dial-label', ['.nm-dial-label']],
        ['Behind, and the two at the top', '.nm-round', ['.nm-round']],
        ['the filled button', '.nm-primary', ['.nm-primary', ...CARD]],
        ['the others', '.nm-quiet', CARD],
        ['the quiet ways out', '.nm-plain', CARD],
        ['the link home', '.nm-link', CARD],
        ['how many are lit', '.nm-eyebrow', CARD],
        ['a card\'s small headings', '.nm-sub', CARD],
        ['a card\'s small print', '.nm-help', CARD]
    ])('%s (%s)', (_, words, backs) => {
        expect([words, declOf(words, 'color')]).toEqual([words, expect.any(String)]);
        for (const ground of [[255, 255, 255], [0, 0, 0]]) {
            const under = [...backs].reverse().reduce((below, back) => over(colorOf(declOf(back, 'background')), below), ground);
            const found = ratio(colorOf(declOf(words, 'color')), under);
            expect([ground[0], found >= 4.5 || found]).toEqual([ground[0], true]);
        }
    });
});
