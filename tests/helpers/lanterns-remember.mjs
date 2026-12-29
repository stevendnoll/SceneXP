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
 * make is held by suites of its own (tests/lanterns-stranger, -bark and
 * -voicebox). When a voice is made, how many are left and which is next are
 * still the page's own, and still what a test sees.
 *
 * And all of it, and THE WEATHER, which is drawn every frame, goes at the speed
 * it has in a browser (plain-speed.mjs). It is the page's own code, every line of
 * it, and the weather's suite is tests/lanterns-walkweather.
 *
 * Call it before the page is imported, from a file in tests/.
 */

import { loadAtPlainSpeed } from './plain-speed.mjs';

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
    const load = (name) => loadAtPlainSpeed(new URL(`../../www/lanterns/js/${name}.min.js`, import.meta.url), { get THREE() { return globalThis.THREE; } });
    const [voicebox, stranger, bark, air] = await Promise.all(['voicebox', 'stranger', 'bark', 'walkair'].map(load));
    jest.unstable_mockModule('../www/lanterns/js/walkair.min.js', () => air);
    const strangerOf = once(stranger.strangerOf);
    const barkPixels = once(bark.barkPixels);
    jest.unstable_mockModule('../www/lanterns/js/stranger.min.js', () => ({ ...stranger, strangerOf }));
    jest.unstable_mockModule('../www/lanterns/js/bark.min.js', () => ({ ...bark, barkPixels }));

    const sung = new Map();
    jest.unstable_mockModule('../www/lanterns/js/voicebox.min.js', () => ({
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
