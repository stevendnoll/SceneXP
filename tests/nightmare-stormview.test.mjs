// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The lightning as it is seen (www/nightmare/js/stormview.js), and the light a
 * stroke throws (stage.js `setFlash`).
 *
 * The promise is the governor's other half: the walk decides when a stroke
 * falls, and the part that shows it never shows one nobody asked for, never two
 * for one, and never quickly for a visitor who asks for less motion.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG, NIGHTMARE_LIGHTNING: STORM } = await import('../www/nightmare/js/config.js');
const { walkRules } = await import('../www/nightmare/js/walkground.js');
const V = await import('../www/nightmare/js/stormview.js');
const S = await import('../www/nightmare/js/stage.js');

const C = walkRules(NIGHTMARE_CONFIG);
const DT = 1 / 60;
beforeAll(async () => {
    globalThis.THREE = await loadRealThree();
});

/** Play a stroke out: the level each frame until it has gone. */
function playOut(storm, stroke = { bearing: 0.2, side: 1 }, seconds = 4) {
    storm.strike(stroke);
    const levels = [];
    for (let t = 0; t < seconds; t += DT) levels.push(storm.sync(DT));
    return levels;
}

/** How many separate swells there are in a run of levels. */
const swells = (levels) => levels.filter((v, i) => v > 0 && (i === 0 || levels[i - 1] === 0)).length;

describe('the lightning', () => {
    test('NOTHING FALLS THAT WAS NOT ASKED FOR, however long it goes on, and one asked for is one swell', () => {
        const storm = V.createStormView(C, STORM, { seed: 3 });
        for (let i = 0; i < 60 * 400; i++) expect(storm.sync(DT) > 0 ? 'a stroke' : 'none').toBe('none');
        const levels = playOut(storm);
        expect(swells(levels)).toBe(1);
        expect(Math.max(...levels)).toBeGreaterThan(0.9);
        expect(levels[levels.length - 1]).toBe(0);
        // It comes up, and then it only goes down: nothing in it flickers.
        const top = levels.indexOf(Math.max(...levels));
        for (let i = 1; i <= top; i++) expect(levels[i]).toBeGreaterThanOrEqual(levels[i - 1]);
        for (let i = top + 1; i < levels.length; i++) expect(levels[i]).toBeLessThanOrEqual(levels[i - 1]);
        expect(storm.state().struck).toBe(1);
    });

    test('LESS MOTION IS A SLOW GLOW: under a third as bright, and half a second coming up', () => {
        const storm = V.createStormView(C, STORM, { seed: 3, still: true });
        const levels = playOut(storm);
        expect(swells(levels)).toBe(1);
        expect(Math.max(...levels)).toBeLessThan(0.34);
        expect(levels.indexOf(Math.max(...levels)) * DT).toBeGreaterThan(0.35);
        for (let i = 1; i < levels.length; i++) expect(Math.abs(levels[i] - levels[i - 1])).toBeLessThan(0.02);
        // And it still shows them.
        expect(Math.max(...levels) * C.flash.level).toBeGreaterThan(C.light.hold);
    });

    test('what it shows is lit from over the shoulder, on the side the stroke fell', () => {
        const storm = V.createStormView(C, STORM, { seed: 5 });
        for (const side of [1, -1]) {
            storm.strike({ bearing: 0.3 * side, side });
            const from = storm.bearing();
            expect(Math.sign(from)).toBe(side);
            // Behind the visitor, so faces turned to them are lit.
            expect(Math.cos(from)).toBeLessThan(0);
        }
    });

    test('a new walk begins with nothing struck, and a picture can hold one at its height', () => {
        const storm = V.createStormView(C, STORM, { seed: 5 });
        storm.strike({ bearing: 0, side: 1 });
        storm.sync(DT);
        storm.sync(0.03);
        expect(storm.state().level).toBeGreaterThan(0);
        storm.reset();
        expect(storm.state()).toMatchObject({ level: 0, struck: 0, held: null });
        for (let i = 0; i < 120; i++) expect(storm.sync(DT)).toBe(0);
        storm.hold(C.lightning.attackSeconds, { bearing: 0.4, side: 1 });
        for (let i = 0; i < 120; i++) expect(storm.sync(DT)).toBeGreaterThan(0.95);
    });
});

describe('the stage\'s part of it', () => {
    test('THE FLASH COMES FROM WHERE IT IS TOLD, and goes out', () => {
        const built = S.buildScene(C, { aspect: 16 / 9 });
        built.setFlash(1, 1.3);
        const at = built.flash.position;
        expect(Math.atan2(at.x, -at.z)).toBeCloseTo(1.3, 6);
        expect(built.flash.intensity).toBeCloseTo(C.flash.level, 9);
        built.setFlash(0.5, 1.3);
        expect(built.flash.intensity).toBeCloseTo(C.flash.level / 2, 9);
        built.setFlash(0, -0.4);
        expect(built.flash.intensity).toBe(0);
    });
});
