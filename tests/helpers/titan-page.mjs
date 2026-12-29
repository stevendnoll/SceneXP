// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A VISITOR AT THE TITAN PAGE, FOR THE SUITES THAT ARE ONE: www/titan's
 * main.js booted under the DOM and THREE stubs, and the few things a visitor
 * does to it. Shared by tests/titan-main, titan-cards, titan-arsenal,
 * titan-setting and titan-page-sound.
 *
 * They were one file until 2026-12-28. Every boot loads the page afresh, and
 * Jest and Node keep every copy of it for as long as the process lives, with
 * the machine code made for it. At about 200 MB of that Node has no room left
 * and spends its time looking for some, which reads as a test that never
 * ends. A hundred boots in one file came to 174 MB. SO A NEW GROUP OF TESTS
 * GOES IN THE SMALLEST FILE, or in one of its own.
 *
 * `dom` and `main` are the page as it was last booted. Call `atThePage()`
 * once, inside the file's describe.
 */
import { jest } from '@jest/globals';
import { installThree } from './three-stub.mjs';
import { installDom, flushAsync, fire } from './dom-stub.mjs';
import { installFakeAudio } from './fake-audio.mjs';

export const { ON_FIELD, distancesOf } = await import('../../www/titan/js/board.js');

export const { TITAN_CONFIG: CONFIG } = await import('../../www/titan/js/config.js');
// A lost run's card comes up when its shot ends (TASKS T9c): with a convoy
// for the transports that got away, or sooner with none.
// A loss's card comes once the charging titan's foot has come down on the
// gun (charge.js), which depends on how far it had to come and how tall it
// is; with none left standing, at the old moment. A little after either.
export const LOST_CARD = (shot) => (shot.plan ? shot.plan.card : CONFIG.finale.lost.calm.card) + 0.2;
export const { giveWeapon } = await import('../../www/titan/js/gun.js');
export const { jointsOf } = await import('../../www/titan/js/rig.js');

export const KEYS = CONFIG.storage;
export const HZ = CONFIG.sim.hz;
export const STEP = 1 / HZ;
export const CARDS = ['briefing', 'pause', 'settings', 'end'];

export let dom;
export let main;

/** The timers of each test, and the page put away after it. */
export function atThePage() {
    beforeEach(() => {
        jest.useFakeTimers({ doNotFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'queueMicrotask', 'nextTick', 'setImmediate'] });
    });
    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
        if (dom) dom.uninstall();
        dom = null;
    });
}

/** Boot the page. `stored` is what this browser already keeps. The
 *  opening (TASKS T9a) is skipped as a visitor would skip it, unless the
 *  test is about it (`watch`). */
export async function boot({ touch = false, stored = {}, lock = false, reduced = false, location = {}, watch = false } = {}) {
    installThree();
    dom = installDom();
    Object.assign(dom.windowStub.location, { hostname: 'www.scenexp.com', search: '', ...location });
    // A browser with Web Audio, recorded (tests/helpers/fake-audio.mjs).
    dom.audio = installFakeAudio(dom.windowStub);
    dom.windowStub.matchMedia = (media) => ({ media, matches: (touch && /coarse/.test(media)) || (reduced && /reduced-motion/.test(media)) });
    for (const [key, value] of Object.entries(stored)) globalThis.localStorage.setItem(key, value);
    // A browser that can hand over the mouse, when a test wants one.
    if (lock) dom.el('game-canvas').requestPointerLock = () => { dom.asked = (dom.asked || 0) + 1; };
    jest.resetModules();
    main = await import('../../www/titan/js/main.js');
    await flushAsync(40);
    if (!watch && main.getState().phase === 'intro') dom.el('skip-intro-btn').click();
    return main;
}

export const body = () => dom.documentStub.body;
export const key = (code, target = body()) => fire(dom.documentStub, 'keydown', { code, target, preventDefault() {} });
export const keyUp = (code) => fire(dom.documentStub, 'keyup', { code });
export const cardsUp = () => CARDS.filter((card) => !dom.el(`${card}-card`).classList.contains('hidden'));
export const shown = (id) => dom.el(id).classList.contains('visible');
export const text = (id) => dom.el(id).textContent;
export const run = () => main.getState().run;
/** `seconds` of play, a rule step a frame. */
export const play = (seconds) => { for (let i = 0; i < Math.round(seconds * HZ); i++) main.frame(STEP); };
export const start = (level) => {
    if (level) for (const l of ['easy', 'medium', 'hard', 'chaos']) dom.el(`level-${l}`).checked = l === level;
    dom.el('start-btn').click();
};
export const setLock = (on) => {
    dom.documentStub.pointerLockElement = on ? dom.el('game-canvas') : null;
    fire(dom.documentStub, 'pointerlockchange');
};
