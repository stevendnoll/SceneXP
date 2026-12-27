// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Nothing in the walk is a file: its figures are carved, its bark drawn and
 * its voices sung on the visitor's own machine as the page opens. A page test
 * opens the page afresh each time, and making all of that again was most of
 * what it spent.
 *
 * `rememberWhatIsMade(jest)` has each thing made once for the whole file, by the
 * page's own code, and hands a copy of it to every page after the first. All
 * three are pure, the same every time for what they are asked, and what they
 * make is held by suites of its own (tests/nightmare-stranger, -bark and
 * -voicebox). When a voice is made, how many are left and which is next are
 * still the page's own, and still what a test sees.
 *
 * Call it before the page is imported, from a file in tests/.
 */

/** A copy, all the way down, so that no page can change another's. */
function copyOf(value) {
    if (ArrayBuffer.isView(value)) return value.slice();
    if (Array.isArray(value)) return value.map(copyOf);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, one]) => [key, copyOf(one)]));
    return value;
}

/** `make`, made once for each thing it is asked. */
function once(make) {
    const made = new Map();
    return (...asked) => {
        const key = JSON.stringify(asked);
        if (!made.has(key)) made.set(key, make(...asked));
        return copyOf(made.get(key));
    };
}

export async function rememberWhatIsMade(jest) {
    // (One at a time: they share a module, and Jest links one graph at once.)
    const voicebox = await import('../../www/nightmare/js/voicebox.js');
    const stranger = await import('../../www/nightmare/js/stranger.js');
    const bark = await import('../../www/nightmare/js/bark.js');
    const strangerOf = once(stranger.strangerOf);
    const barkPixels = once(bark.barkPixels);
    jest.unstable_mockModule('../www/nightmare/js/stranger.min.js', () => ({ ...stranger, strangerOf }));
    jest.unstable_mockModule('../www/nightmare/js/bark.min.js', () => ({ ...bark, barkPixels }));

    const sung = new Map();
    jest.unstable_mockModule('../www/nightmare/js/voicebox.min.js', () => ({
        ...voicebox,
        createCries: (cries, options) => voicebox.createCries(Object.fromEntries(Object.entries(cries).map(([name, cry]) => [name, {
            ...cry,
            make(seed, take) {
                const key = `${name} ${seed} ${take}`;
                // (A throat has no way of its own to be made: `sing` makes it, on
                // the seed `createCries` gives it.)
                if (!sung.has(key)) sung.set(key, cry.make ? cry.make(seed, take) : voicebox.sing(cry, seed + take * 7919));
                return sung.get(key);
            }
        }])), options)
    }));
}
