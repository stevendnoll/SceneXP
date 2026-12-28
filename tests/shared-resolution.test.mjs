// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Tests for www/shared/js/resolution-1.0.0.js, adaptive resolution.
 *
 * Promoted from High Water on 2026-09-24 for Tornado Alley. The policy's own
 * properties (backs off when slow, measured against the display, settles
 * rather than hunts) are held by tests/highwater-quality.test.mjs, which runs
 * through this part now. This suite holds the wiring: what reaches the
 * renderer, and when.
 */
const R = await import('../www/shared/js/resolution-1.0.0.js');
const { OCEAN_CONFIG } = await import('../www/highwater/js/config.js');

const Q = R.RESOLUTION_DEFAULTS;

function fakeRenderer() {
    const calls = [];
    return {
        calls,
        setPixelRatio: (r) => calls.push(['ratio', r]),
        setSize: (w, h, style) => calls.push(['size', w, h, style])
    };
}

function build(extra = {}) {
    const renderer = fakeRenderer();
    let ceiling = 2;
    const res = R.createResolution({
        renderer,
        ceiling: () => ceiling,
        size: () => [390, 844],
        ...extra
    });
    return { renderer, res, setCeiling: (c) => { ceiling = c; } };
}

/** Feed `n` frames of `seconds` each. */
const feed = (res, seconds, n) => { for (let i = 0; i < n; i++) res.sample(seconds); };
const ratios = (renderer) => renderer.calls.filter((c) => c[0] === 'ratio').map((c) => c[1]);

test('THE DEFAULTS ARE HIGH WATER\'S, the numbers it was QA\'d with', () => {
    expect({ ...Q }).toEqual(OCEAN_CONFIG.quality);
    expect(Object.isFrozen(Q)).toBe(true);
});

test('apply sizes the canvas at the device ceiling, in CSS pixels, without touching its style', () => {
    const { renderer, res } = build();
    res.apply();
    expect(renderer.calls).toEqual([['ratio', 2], ['size', 390, 844, false]]);
    expect(res.readout()).toMatchObject({ ratio: 2, ceiling: 2, scale: 1 });
});

test('a device that keeps up is never touched', () => {
    const { renderer, res } = build();
    res.apply();
    feed(res, 1 / 60, 2000);
    expect(ratios(renderer)).toEqual([2]);
});

test('A SLOW STRETCH BACKS OFF, a step at a time, down to the floor', () => {
    const { renderer, res } = build();
    res.apply();
    feed(res, 1 / 60, Q.settleFrames + 30);
    feed(res, 1 / 20, 400);
    const seen = ratios(renderer);
    expect(seen.length).toBeGreaterThan(3);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeLessThan(seen[i - 1]);
    expect(res.readout().scale).toBe(Q.minScale);
    expect(seen[seen.length - 1]).toBeCloseTo(2 * Q.minScale, 10);
});

test('and it climbs back once the hard part is over', () => {
    const { res } = build();
    res.apply();
    feed(res, 1 / 60, Q.settleFrames + 30);
    feed(res, 1 / 20, 400);
    feed(res, 1 / 60, 60 * 60);
    expect(res.readout().scale).toBe(1);
});

test('frames that say nothing about the device are left out', () => {
    const { renderer, res } = build();
    res.apply();
    // A tab coming back, a zero delta, a negative one.
    feed(res, Q.ignoreAboveSeconds + 0.01, 500);
    feed(res, 0, 500);
    feed(res, -1, 500);
    expect(res.state().frames).toBe(0);
    expect(ratios(renderer)).toEqual([2]);
});

test('PINNED FOR A CAPTURE: full resolution at once, and held through slow frames', () => {
    const { renderer, res } = build();
    res.apply();
    feed(res, 1 / 60, Q.settleFrames + 30);
    feed(res, 1 / 20, 400);
    expect(res.readout().scale).toBe(Q.minScale);
    expect(res.pin(true)).toEqual({ pinned: true, ratio: 2 });
    expect(ratios(renderer).pop()).toBe(2);
    const before = renderer.calls.length;
    feed(res, 1 / 20, 400);
    expect(renderer.calls.length).toBe(before);
    // Unpinned, it goes back to measuring.
    expect(res.pin(false)).toEqual({ pinned: false, ratio: 2 });
    feed(res, 1 / 20, 400);
    expect(res.readout().scale).toBeLessThan(1);
});

test('a resize takes the new ceiling and keeps the scale it had settled on', () => {
    const { renderer, res, setCeiling } = build();
    res.apply();
    feed(res, 1 / 60, Q.settleFrames + 30);
    feed(res, 1 / 20, 70);
    const scale = res.readout().scale;
    expect(scale).toBeLessThan(1);
    setCeiling(1);
    res.apply();
    expect(ratios(renderer).pop()).toBeCloseTo(scale, 3);
    expect(res.readout().ceiling).toBe(1);
});

test('overrides reach the policy, and with no renderer it does nothing', () => {
    const { res } = build({ quality: { minScale: 0.9 } });
    res.apply();
    feed(res, 1 / 60, Q.settleFrames + 30);
    feed(res, 1 / 20, 400);
    expect(res.readout().scale).toBe(0.9);
    const none = R.createResolution({ ceiling: () => 1, size: () => [1, 1] });
    none.apply();
    none.sample(1 / 60);
    expect(none.state().frames).toBe(0);
});

test('the policy on its own: unchanged before it has settled', () => {
    const sample = { frame: 1, best: 0.001, scale: 0.7, since: 99, frames: Q.settleFrames - 1 };
    expect(R.nextPixelScale(sample)).toBe(0.7);
});

describe('WHAT A SCENE MAY ASK FOR: a pace that is fast enough, and a yardstick from frames with nothing in them', () => {
    const quality = { enough: 1 / 60 };

    test('A FAST SCREEN IS NOT CHASED: 80 frames a second on one that could show 120 is left sharp, and without the option it is not', () => {
        const scaleAfter = (options) => {
            const { res } = build(options);
            res.apply();
            feed(res, 1 / 120, Q.settleFrames + 60);
            feed(res, 1 / 80, 1200);
            return res.readout().scale;
        };
        expect(scaleAfter({ quality })).toBe(1);
        expect(scaleAfter({})).toBeLessThan(0.7);
    });

    test('but one that falls short of that backs off as before, and climbs back', () => {
        const { res } = build({ quality });
        res.apply();
        feed(res, 1 / 120, Q.settleFrames + 60);
        feed(res, 1 / 40, 400);
        const low = res.readout().scale;
        expect(low).toBeLessThan(0.8);
        feed(res, 1 / 60, 3000);
        expect(res.readout().scale).toBeGreaterThan(low);
    });

    test('A SCENE THAT NEVER ONCE KEPT UP is found out by the frames before it, which had nothing in them', () => {
        const scaleAfter = (rests) => {
            const { res } = build({ quality });
            res.apply();
            for (let i = 0; i < rests; i++) res.rest(1 / 60);
            feed(res, 1 / 38, 600);
            return res.readout().scale;
        };
        expect(scaleAfter(0)).toBe(1);
        expect(scaleAfter(Q.settleFrames - 1)).toBe(1);
        expect(scaleAfter(Q.settleFrames)).toBeLessThan(0.8);
        // IN A ROW: many short rests, with something drawn between, are not a long one.
        const { res } = build({ quality });
        for (let i = 0; i < 20; i++) {
            for (let j = 0; j < Q.settleFrames / 3; j++) res.rest(1 / 60);
            res.sample(1 / 38);
        }
        expect(res.state().best).toBe(Infinity);
    });

    test('a phone that begins to save its battery draws half as often, and is not called slow once it has rested', () => {
        const { res } = build({ quality });
        res.apply();
        for (let i = 0; i < 100; i++) res.rest(1 / 60);
        feed(res, 1 / 60, 100);
        for (let i = 0; i < 200; i++) res.rest(1 / 30);
        feed(res, 1 / 30, 900);
        expect(res.readout().scale).toBe(1);
    });

    test('resting draws nothing and sizes nothing, says nothing where it was not asked for, and an odd frame is left out', () => {
        const { renderer, res } = build();
        res.apply();
        const before = res.state();
        for (let i = 0; i < 200; i++) res.rest(1 / 60);
        expect(res.state()).toEqual(before);
        const { renderer: other, res: asks } = build({ quality });
        for (const delta of [0, -1, 0.5]) for (let i = 0; i < 100; i++) asks.rest(delta);
        expect(asks.state().rested).toBe(0);
        for (let i = 0; i < 200; i++) asks.rest(1 / 60);
        expect(asks.readout().bestMs).toBeCloseTo(16.67, 1);
        expect(other.calls).toEqual([]);
        expect(renderer.calls).toHaveLength(2);
    });
});
