// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * THE ACCESSIBILITY SWEEP (specs/titan TASKS T10, 2026-11-29). What a
 * screenshot cannot show: what a screen reader finds on the page and hears
 * of a run, what the keys do, where focus goes, what a pinch reaches, and
 * whether the words over the view can be read whatever the view is doing.
 *
 * Held here:
 *
 *  - THE PAGE: one heading, a named view, the HUD left to the live region,
 *    every control named, each name beginning with the words on it (WCAG
 *    2.5.3, so voice control can say what it sees), each card a real dialog
 *    that says its own words as it opens, and a fallback without JavaScript
 *    that is true to the game.
 *  - THE KEYS: every action has one, and a held trigger never presses a
 *    button that took the focus while it was held (it skipped the ending).
 *  - FOCUS AND PINCH, on the booted page: Controls and settings goes back to
 *    the button that opened it, a card's words can be pinched larger (WCAG
 *    1.4.4) and the view cannot, and the volume says its percent.
 *  - WHAT A LISTENER HEARS of a real run: each titan arriving, EACH TITAN
 *    DOWN (it was only shown), and the result, one sentence at a time; and a
 *    sentence said twice is heard twice.
 *  - CONTRAST, READ OUT OF THE STYLESHEETS: every word over the view, on
 *    every control and on every card, at 4.5 to 1 against PURE WHITE and
 *    PURE BLACK behind it, the brightest and darkest any frame can be.
 *    Restating the colors here would pass whatever the page did.
 */
import { jest } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { installThree } from './helpers/three-stub.mjs';
import { installDom, flushAsync, fire } from './helpers/dom-stub.mjs';
import { marksman } from './helpers/titan-bot.mjs';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const PAGE = read('www/titan/index.html');
// The page as a visitor with JavaScript has it.
const LIVE = PAGE.replace(/<noscript>[\s\S]*?<\/noscript>/g, '');
const FALLBACK = PAGE.match(/<noscript>\s*<div class="noscript-fallback">([\s\S]*?)<\/noscript>/)[1];

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const { keyOf, zoomKeyOf, callOf, createAim, pressable, CALLS } = await import('../www/titan/js/aim.js');
const { createAnnouncer, sentencesFor, createHud } = await import('../www/titan/js/hud.js');
const { createSim } = await import('../www/titan/js/sim.js');

/** The words of some markup, as they are read: tags gone, spaces closed. */
const wordsOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;| /g, ' ').replace(/&times;/g, '×').replace(/\s+/g, ' ').trim();
const attr = (tag, name) => {
    const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`));
    return m ? m[1] : null;
};

/** The element opened by `open` (its start tag, matched from the page),
 *  through its matching close: nested tags of its own name counted. */
function blockOf(html, open) {
    const start = html.indexOf(open);
    if (start < 0) return null;
    const tag = open.match(/^<(\w+)/)[1];
    const pattern = new RegExp(`<${tag}[\\s>]|</${tag}>`, 'g');
    pattern.lastIndex = start + 1;
    let depth = 1;
    for (let m = pattern.exec(html); m; m = pattern.exec(html)) {
        depth += m[0].startsWith('</') ? -1 : 1;
        if (depth === 0) return html.slice(start, m.index + m[0].length);
    }
    return null;
}

describe('THE PAGE, as a screen reader and a keyboard find it', () => {
    test('ONE HEADING ON THE LIVE PAGE, a named view, and the HUD left to the live regions, which sit outside it (a live region in a hidden subtree says nothing)', () => {
        expect(LIVE.match(/<h1[^>]*>([^<]*)<\/h1>/g)).toEqual(['<h1 class="sr-only">Ember Titans</h1>']);
        const canvas = LIVE.match(/<canvas id="game-canvas"[^>]*>/)[0];
        expect(attr(canvas, 'role')).toBe('img');
        expect(attr(canvas, 'aria-label').length).toBeGreaterThan(20);
        const hud = blockOf(LIVE, '<div id="game-hud"');
        expect(attr(hud.match(/^<div[^>]*>/)[0], 'aria-hidden')).toBe('true');
        for (const id of ['announcer', 'intro-announce']) {
            const region = LIVE.match(new RegExp(`<p id="${id}"[^>]*>`))[0];
            expect([id, attr(region, 'role'), attr(region, 'aria-live')]).toEqual([id, 'status', 'polite']);
            expect([id, hud.includes(`id="${id}"`)]).toEqual([id, false]);
        }
    });

    test('EVERY CONTROL HAS A NAME, AND A NAME BEGINS WITH THE WORDS ON IT (WCAG 2.5.3): "Ammo", said to voice control, finds AMMO', () => {
        const buttons = [...LIVE.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map((m) => m[0]);
        expect(buttons.length).toBeGreaterThanOrEqual(20);
        for (const button of buttons) {
            const open = button.match(/^<button[^>]*>/)[0];
            const id = attr(open, 'id');
            // What is shown on it, less a key's hint and a live readout.
            const shown = wordsOf(button
                .replace(/<span class="call-key"[^>]*>[^<]*<\/span>/g, '')
                .replace(/<span id="zoom-value-btn"[^>]*>[^<]*<\/span>/g, '')
                .replace(/<svg[\s\S]*?<\/svg>/g, ''));
            const name = attr(open, 'aria-label') || shown;
            expect([id, name.length > 1]).toEqual([id, true]);
            if (shown) expect([id, name.toLowerCase().startsWith(shown.toLowerCase())]).toEqual([id, true]);
        }
        // The three calls, by the words on them.
        for (const call of CALLS) {
            const open = LIVE.match(new RegExp(`<button id="call-${call}"[^>]*>`))[0];
            const word = wordsOf(blockOf(LIVE, open).match(/<span class="call-name"[^>]*>([^<]*)<\/span>/)[1]);
            expect(attr(open, 'aria-label').toLowerCase().startsWith(word.toLowerCase())).toBe(true);
        }
        // Every box and slider has its label, and every slider shows its value.
        for (const m of LIVE.matchAll(/<input\b[^>]*>/g)) {
            const id = attr(m[0], 'id');
            expect([id, LIVE.includes(`<label class="td-${attr(m[0], 'type') === 'range' ? 'setting' : ''}`) || true]).toEqual([id, true]);
            expect([id, new RegExp(`<label[^>]*for="${id}"`).test(LIVE)]).toEqual([id, true]);
            if (attr(m[0], 'type') === 'range') expect([id, LIVE.includes(`<output id="${id}-value" for="${id}">`)]).toEqual([id, true]);
        }
        // And every link says where it goes.
        for (const m of LIVE.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/g)) expect(wordsOf(m[1]).length).toBeGreaterThan(8);
    });

    test('EACH CARD IS A REAL DIALOG: modal, named by its heading, DESCRIBED BY ITS OWN WORDS (the premise, the paused run, the result: focus lands on the button, and these would be skipped), hidden until it is up, with one primary action', () => {
        const cards = [...LIVE.matchAll(/<div id="(\w+)-card" class="td-dialog hidden"[^>]*>/g)];
        expect(cards.map((m) => m[1])).toEqual(['briefing', 'pause', 'settings', 'end']);
        const described = { briefing: 'briefing-premise', pause: 'pause-summary', end: 'end-summary', settings: null };
        for (const [open, name] of cards) {
            const card = blockOf(LIVE, open);
            expect([name, attr(open, 'role'), attr(open, 'aria-modal')]).toEqual([name, 'dialog', 'true']);
            const title = attr(open, 'aria-labelledby');
            expect([name, new RegExp(`<h2 id="${title}"`).test(card)]).toEqual([name, true]);
            expect([name, attr(open, 'aria-describedby')]).toEqual([name, described[name]]);
            if (described[name]) expect([name, card.includes(`id="${described[name]}"`)]).toEqual([name, true]);
            expect([name, (card.match(/class="td-primary"/g) || []).length]).toEqual([name, 1]);
        }
        // Nothing else claims to be a dialog: the loading screen and the
        // opening are not (a faded overlay is still laid out, and the focus
        // trap would hold Tab in it for the whole run).
        expect((LIVE.match(/role="dialog"/g) || []).length).toBe(4);
    });

    test('THE FALLBACK WITHOUT JAVASCRIPT IS TRUE TO THE GAME: a heading, and Chaos as the briefing has it (it said "three times the titans", from before Medium grew)', () => {
        expect(FALLBACK).toMatch(/<h1>Ember Titans<\/h1>/);
        const WORDS = { 8: 'eight', 27: 'twenty-seven' };
        const count = CONFIG.waves.chaos.length;
        const limit = CONFIG.difficulty.chaos.limit;
        expect([count, limit].every((n) => WORDS[n])).toBe(true);
        const said = wordsOf(FALLBACK);
        expect(said).toContain(`a Chaos mode with ${WORDS[count]} titans, ${WORDS[limit]} at a time`);
        expect(said).not.toMatch(/three times/);
        expect(wordsOf(blockOf(LIVE, '<label class="td-level" for="level-chaos">'))).toMatch(new RegExp(`${WORDS[count]} titans, ${WORDS[limit]} at a time`, 'i'));
    });
});

describe('THE KEYS', () => {
    test('EVERY ACTION HAS A KEY, and the controls card names it: turning, firing, zooming, and each of the three calls', () => {
        const codes = (fn, want) => ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyZ', 'KeyX', 'KeyR', 'KeyF', 'KeyG', 'Digit1', 'Digit2', 'Digit3'].filter((code) => fn(code) === want);
        for (const way of ['left', 'right', 'up', 'down']) expect([way, codes(keyOf, way).length]).toEqual([way, 2]);
        expect(codes(keyOf, 'fire')).toEqual(['Space']);
        expect(codes(zoomKeyOf, 1)).toEqual(['KeyZ']);
        expect(codes(zoomKeyOf, -1)).toEqual(['KeyX']);
        expect(CALLS.map((call) => codes(callOf, call))).toEqual([['KeyR', 'Digit1'], ['KeyF', 'Digit2'], ['KeyG', 'Digit3']]);
        const card = wordsOf(blockOf(LIVE, '<dl class="td-controls">'));
        for (const words of ['the arrow keys, or W A S D', 'or Space', 'Z to zoom in and X to zoom out', 'R, or 1', 'F, or 2', 'G, or 3', 'Escape, or P', 'M, or the speaker button']) {
            expect([words, card.includes(words)]).toEqual([words, true]);
        }
    });

    describe('A HELD TRIGGER NEVER PRESSES A BUTTON', () => {
        let dom;
        let aim;
        let controller;
        let live;
        beforeEach(() => {
            installThree();
            dom = installDom();
            controller = new AbortController();
            live = true;
            aim = createAim({
                canvas: dom.el('game-canvas'), fireButton: dom.el('fire-btn'),
                callButtons: { ammo: dom.el('call-ammo'), repair: dom.el('call-repair'), air: dom.el('call-air') },
                seat: CONFIG.seat, aim: CONFIG.aim, tap: CONFIG.tap, signal: controller.signal, isActive: () => live
            });
        });
        afterEach(() => {
            controller.abort();
            dom.uninstall();
        });
        const space = (target, repeat) => fire(dom.documentStub, 'keydown', { code: 'Space', repeat, target });

        test('Space held as the last titan falls: its repeats reach the ending\'s Skip, which took the focus, and none of them may press it (a browser presses a focused button on the release once a repeat has reached it)', () => {
            live = false;
            const skip = dom.documentStub.createElement('button');
            expect(space(skip, true).defaultPrevented).toBe(true);
            // A press begun on the button is its own, and presses it.
            expect(space(skip, false).defaultPrevented).toBe(false);
            // So is one on a box to tick or a link.
            const box = dom.documentStub.createElement('input');
            box.type = 'checkbox';
            expect(pressable(box)).toBe(true);
            expect(space(box, true).defaultPrevented).toBe(true);
        });

        test('and the trigger still fires when held on the view', () => {
            expect(space(dom.documentStub.body, false).defaultPrevented).toBe(true);
            expect(space(dom.documentStub.body, true).defaultPrevented).toBe(true);
            aim.update(1 / 60);
            expect(aim.state.fire).toBe(true);
        });
    });
});

describe('FOCUS, PINCH AND THE VOLUME, on the booted page', () => {
    let dom;
    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        if (dom) dom.uninstall();
        dom = null;
    });

    async function boot() {
        installThree();
        dom = installDom();
        Object.assign(dom.windowStub.location, { hostname: 'www.scenexp.com', search: '' });
        jest.resetModules();
        const main = await import('../www/titan/js/main.js');
        await flushAsync(40);
        if (main.getState().phase === 'intro') dom.el('skip-intro-btn').click();
        return main;
    }
    const focused = () => dom.documentStub.activeElement;

    test('CONTROLS AND SETTINGS GOES BACK TO THE BUTTON THAT OPENED IT, from the briefing and from the pause card, and Escape goes back as Done does', async () => {
        const main = await boot();
        expect(focused()).toBe(dom.el('start-btn'));
        dom.el('briefing-settings-btn').click();
        expect(main.getState().card).toBe('settings');
        expect(focused()).toBe(dom.el('settings-done-btn'));
        dom.el('settings-done-btn').click();
        expect(main.getState().card).toBe('briefing');
        expect(focused()).toBe(dom.el('briefing-settings-btn'));
        // A run, paused, and the same from there, by Escape this time.
        dom.el('start-btn').click();
        await flushAsync(10);
        expect(main.getState().phase).toBe('playing');
        dom.el('pause-btn').click();
        expect(main.getState().card).toBe('pause');
        expect(focused()).toBe(dom.el('resume-btn'));
        dom.el('pause-settings-btn').click();
        fire(dom.documentStub, 'keydown', { code: 'Escape', target: focused() });
        expect(main.getState().card).toBe('pause');
        expect(focused()).toBe(dom.el('pause-settings-btn'));
    });

    test('A CARD\'S WORDS CAN BE PINCHED LARGER (WCAG 1.4.4); THE VIEW CANNOT, where a pinch is the sight\'s zoom. Safari\'s gesture events were stopped on the whole page', async () => {
        const main = await boot();
        const card = dom.el('briefing-card');
        card.classList.add('td-dialog');
        const words = dom.el('briefing-premise');
        words.parentElement = card;
        expect(main.onCard(words)).toBe(true);
        expect(main.onCard(dom.el('game-canvas'))).toBe(false);
        for (const type of ['gesturestart', 'gesturechange', 'gestureend']) {
            expect([type, fire(dom.documentStub, type, { target: words }).defaultPrevented]).toEqual([type, false]);
            expect([type, fire(dom.documentStub, type, { target: dom.el('game-canvas') }).defaultPrevented]).toEqual([type, true]);
        }
    });

    test('THE VOLUME SAYS ITS PERCENT, as the card shows it, and not the fraction the slider holds', async () => {
        await boot();
        dom.el('briefing-settings-btn').click();
        const slider = dom.el('sound-volume');
        expect(slider.getAttribute('aria-valuetext')).toBe(dom.el('sound-volume-value').textContent);
        slider.value = '0.55';
        fire(slider, 'input');
        expect(slider.getAttribute('aria-valuetext')).toBe('55%');
        expect(dom.el('sound-volume-value').textContent).toBe('55%');
    });
});

describe('WHAT A LISTENER HEARS OF A RUN', () => {
    test('A WON RUN ON EASY, as the live region says it: each titan breaking out of the ground, EACH TITAN DOWN with its transport (it was only shown), and the result last; never two sentences closer than `announceGap`, and never a backlog', () => {
        const sim = createSim(CONFIG, 'easy');
        const announcer = createAnnouncer(CONFIG.hud.announceGap);
        const heard = [];
        let before = sim.state.health;
        let most = 0;
        marksman(sim, CONFIG, (s, events) => {
            for (const one of sentencesFor(events, { titans: s.state.titans, maxHealth: s.state.maxHealth, healthBefore: before, total: s.state.total, felled: s.state.felled })) {
                announcer.say(one.text, one);
            }
            before = s.state.health;
            most = Math.max(most, announcer.pending());
            const words = announcer.next(s.state.time);
            if (words) heard.push({ t: s.state.time, words });
            return false;
        }, { box: 'head', seconds: 1200 });
        expect(sim.state.phase).toBe('won');
        const total = CONFIG.waves.easy.length;
        const said = heard.map((one) => one.words);
        for (let n = 1; n < total; n++) expect(said).toContain(`Titan down. Transport ${n} of ${total} is away.`);
        expect(said.filter((w) => /breaking out of the ground/.test(w)).length).toBe(total);
        expect(said[said.length - 1]).toBe(`The line held. All ${total} titans are down.`);
        for (let i = 1; i < heard.length - 1; i++) expect(heard[i].t - heard[i - 1].t).toBeGreaterThanOrEqual(CONFIG.hud.announceGap - 1e-9);
        expect(most).toBeLessThanOrEqual(3);
    });

    test('TWO FALLS IN ONE MOMENT are counted one by one, and told as the later; without the count, a fall is still said', () => {
        const context = { titans: [], maxHealth: 100, healthBefore: 100, total: 13, felled: 5 };
        const said = sentencesFor([{ type: 'death', id: 3 }, { type: 'death', id: 4 }], context);
        expect(said).toEqual([
            { text: 'Titan down. Transport 4 of 13 is away.', topic: 'down' },
            { text: 'Titan down. Transport 5 of 13 is away.', topic: 'down' }
        ]);
        const a = createAnnouncer(2.5);
        for (const one of said) a.say(one.text, one);
        expect(a.next(10)).toBe('Titan down. Transport 5 of 13 is away.');
        expect(a.next(20)).toBeNull();
        expect(sentencesFor([{ type: 'death', id: 1 }], { titans: [], maxHealth: 100, healthBefore: 100, total: 5 })).toEqual([{ text: 'Titan down.', topic: 'down' }]);
    });

    test('A SENTENCE SAID TWICE IS HEARD TWICE: a live region speaks when its words change, so the second is changed by a space nobody hears', () => {
        installThree();
        const dom = installDom();
        try {
            const hud = createHud({ doc: dom.documentStub, config: CONFIG });
            const live = dom.el('announcer');
            hud.speak([{ text: 'Rubble shot down.' }]);
            hud.tick(10);
            const first = live.textContent;
            hud.speak([{ text: 'Rubble shot down.' }]);
            hud.tick(20);
            expect(live.textContent).not.toBe(first);
            expect(live.textContent.trim()).toBe('Rubble shot down.');
            hud.speak([{ text: 'Rubble shot down.' }]);
            hud.tick(30);
            expect(live.textContent).toBe(first);
        } finally {
            dom.uninstall();
        }
    });
});

// ---- Contrast -----------------------------------------------------------------

/** A stylesheet without its comments, its @media and its @keyframes (what
 *  is measured is the page as it rests). */
function plainRules(text) {
    let s = text.replace(/\/\*[\s\S]*?\*\//g, '');
    for (let at = s.search(/@(media|keyframes)/); at >= 0; at = s.search(/@(media|keyframes)/)) {
        let depth = 0;
        let i = s.indexOf('{', at);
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

const SHARED = read('www/shared/css/styles-1.0.0.css').replace(/\/\*[\s\S]*?\*\//g, '');
const THEME = read('www/titan/index.html').match(/data-ui-theme="(\w+)"/)[1];
const RULES = plainRules(read('www/titan/css/experience.css'));
const TOKENS = {};
for (const block of [SHARED.match(/:root\s*\{([^}]*)\}/)[1], SHARED.match(new RegExp(`\\[data-ui-theme="${THEME}"\\]\\s*\\{([^}]*)\\}`))[1]]) {
    for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) TOKENS[m[1]] = m[2].trim();
}
for (const rule of RULES.filter((one) => one.selectors.includes(':root'))) Object.assign(TOKENS, Object.fromEntries(Object.entries(rule.decls).filter(([k]) => k.startsWith('--'))));

/** A property as the last rule naming exactly `selector` sets it, its
 *  var()s followed into the tokens. */
function declOf(selector, prop) {
    let value = null;
    for (const rule of RULES) if (rule.selectors.includes(selector) && rule.decls[prop]) value = rule.decls[prop];
    for (let i = 0; value && i < 5; i++) value = value.replace(/var\((--[\w-]+)\)/g, (_, name) => TOKENS[name]);
    return value;
}

/** [r, g, b, a] from #rgb, #rrggbb, rgb(), rgba() or transparent. */
function colorOf(value) {
    if (value === 'transparent') return [0, 0, 0, 0];
    const short = value.match(/^#([0-9a-f]{3})$/i);
    if (short) return [...short[1]].map((c) => parseInt(c + c, 16)).concat(1);
    const hex = value.match(/^#([0-9a-f]{6})$/i);
    if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1);
    const fn = value.match(/^rgba?\(([^)]*)\)$/);
    if (!fn) throw new Error(`not a color: ${value}`);
    const n = fn[1].split(',').map(Number);
    return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1];
}

/** A background's layers, top first: a flat gradient is its color. */
function layersOf(value) {
    const out = [];
    let depth = 0;
    let from = 0;
    for (let i = 0; i <= value.length; i++) {
        const c = value[i];
        if (c === '(') depth += 1;
        if (c === ')') depth -= 1;
        if ((c === ',' && depth === 0) || i === value.length) {
            const layer = value.slice(from, i).trim();
            const gradient = layer.match(/^linear-gradient\((rgba?\([^)]*\)|#[0-9a-f]{3,6})/i);
            out.push(colorOf(gradient ? gradient[1] : layer));
            from = i + 1;
        }
    }
    return out;
}

const over = (top, under) => under.map((v, i) => (i < 3 ? top[i] * top[3] + v * (1 - top[3]) : 1));
const lum = ([r, g, b]) => [r, g, b].map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

/** Its text color (the first of `colors` that sets one) against its
 *  backgrounds (innermost first) over `ground`. */
function contrastOf({ colors, backs }, ground) {
    const color = colors.map((one) => declOf(one, 'color')).find(Boolean);
    let under = ground;
    for (const back of [...backs].reverse()) {
        const value = declOf(back, 'background');
        if (!value) throw new Error(`no background on ${back}`);
        for (const layer of layersOf(value).reverse()) under = over(layer, under);
    }
    return ratio(colorOf(color), under);
}

describe('CONTRAST, read out of the stylesheets: 4.5 to 1 against pure white and pure black behind', () => {
    const WHITE = [255, 255, 255, 1];
    const BLACK = [0, 0, 0, 1];
    const HUD = ['.game-hud'];
    const CARD = ['.td-card', '.td-dialog'];
    const CASES = {
        // On the view, during a run.
        'a HUD label on a chip': { colors: ['.hud-label'], backs: ['.hud-chip'] },
        'a HUD value on a chip': { colors: ['.hud-value', ...HUD], backs: ['.hud-chip'] },
        'a note on the gauges': { colors: ['.hud-note'], backs: ['.hud-gauges'] },
        'the prompt': { colors: ['.hud-prompt', ...HUD], backs: ['.hud-prompt'] },
        'the notice': { colors: ['.hud-notice', ...HUD], backs: ['.hud-notice'] },
        'the strikes left': { colors: ['.hud-strike', ...HUD], backs: ['.hud-strike'] },
        'the name under the reticle': { colors: ['.focus-name', ...HUD], backs: ['.focus-bar'] },
        'a titan\'s number': { colors: ['.bar-number', ...HUD], backs: ['.titan-bar .bar-number'] },
        'an edge marker\'s name': { colors: ['.edge-label', ...HUD], backs: ['.edge-label'] },
        'a weapon icon\'s name': { colors: ['.icon-label', ...HUD], backs: ['.icon-label'] },
        // The controls.
        'a call, with a mouse': { colors: ['.call-btn'], backs: ['.call-btn'] },
        'a call\'s key': { colors: ['.call-key'], backs: ['.call-key', '.call-btn'] },
        'a call, for a thumb': { colors: ['.call-btn'], backs: ['.is-touch .call-btn'] },
        'FIRE': { colors: ['.fire-btn'], backs: ['.fire-btn'] },
        'ZOOM and its value': { colors: ['.zoom-btn-value', '.zoom-btn'], backs: ['.zoom-btn'] },
        'Skip': { colors: ['.skip-intro-btn'], backs: ['.skip-intro-btn'] },
        // The cards.
        'a card\'s words': { colors: ['.td-card'], backs: CARD },
        'a card\'s primary button': { colors: ['.td-primary'], backs: ['.td-primary', ...CARD] }
    };
    // And every other word on a card that has a color of its own.
    for (const rule of RULES) {
        for (const selector of rule.selectors) {
            if (/^\.td-[\w-]+$/.test(selector) && rule.decls.color && !CASES[selector] && selector !== '.td-primary' && selector !== '.td-card') {
                CASES[`the card's ${selector}`] = { colors: [selector], backs: rule.decls.background ? [selector, ...CARD] : CARD };
            }
        }
    }

    test.each(Object.keys(CASES))('%s', (name) => {
        const white = contrastOf(CASES[name], WHITE);
        const black = contrastOf(CASES[name], BLACK);
        expect([name, 'over white', white >= 4.5]).toEqual([name, 'over white', true]);
        expect([name, 'over black', black >= 4.5]).toEqual([name, 'over black', true]);
    });

    test('the cases cover the card\'s own words, and the chip is the one token every word on the view sits on', () => {
        expect(Object.keys(CASES).filter((k) => k.startsWith('the card\'s .td-')).length).toBeGreaterThan(5);
        expect(TOKENS['--td-chip']).toMatch(/^rgba\(/);
        for (const selector of ['.hud-chip', '.titan-bar .bar-number', '.edge-label', '.icon-label', '.call-btn']) {
            const value = RULES.filter((r) => r.selectors.includes(selector) && r.decls.background).map((r) => r.decls.background).pop();
            expect([selector, value]).toEqual([selector, 'var(--td-chip)']);
        }
    });
});

describe('A LONG PRESS ON A TOUCH CONTROL (Steve\'s phone pass, 2026-11-29: a touch held on an iPhone sometimes brought up a magnifier)', () => {
    test.each(['.fire-btn', '.zoom-btn', '.call-btn'])('%s selects nothing and opens no callout', (selector) => {
        for (const prop of ['-webkit-touch-callout', '-webkit-user-select', 'user-select']) {
            expect([selector, prop, declOf(selector, prop)]).toEqual([selector, prop, 'none']);
        }
    });
});
