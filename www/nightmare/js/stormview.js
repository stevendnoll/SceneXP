// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stormview.js - the lightning, as it is seen (PRD 4.5, TASKS N5).
 *
 * THE SHARED PART OWNS THE FLASH (shared/js/lightning-1.0.0.js, High
 * Water's, by way of Ember Titans): how it rises and dies, and a hard floor
 * under the gap between two. It has no flicker in it. WHEN a stroke falls is
 * the walk's (walkweather.js `strike`), which has already asked the flash
 * governor, so the part's own schedule is set to nothing and every stroke is
 * asked for (`strike`).
 *
 * WHAT COMES OUT IS ONE NUMBER, the level this frame, 0 to 1. The stage
 * lights the woods and the fog with it (stage.js `setFlash`) and the walk holds
 * its figures by it: the same number, in the same frame, so whoever is seen in
 * the flash is held by it.
 *
 * THERE IS NO BOLT TO BE SEEN, in a fog: all of it goes white. And ONE LIGHT,
 * NOT TWO. The part makes a light of its own, and the stage already has the
 * flash's, which is the rule's. So the part is given no scene to put anything
 * in, and builds no bolt (config `lightning.boltChance`).
 *
 * FOR A VISITOR WHO ASKS FOR LESS MOTION (`still`) the part makes each
 * stroke one slow swell at under a third of the brightness. It still shows
 * them, and it still holds them.
 */

import { initLightning, updateLightning, forceStrike, resetLightning } from '../../shared/js/lightning-1.0.0.min.js';
import { seeded } from './woods.min.js';

/**
 * The storm. `lightning` is the shared part's settings (config.js
 * NIGHTMARE_LIGHTNING). Returns `{ strike, sync, hold, reset, bearing, state }`.
 */
export function createStormView(config, lightning, { still = false, seed = 1 } = {}) {
    initLightning(null, null, lightning, {
        sky: { uniforms: { uFlash: { value: 0 } } }, random: seeded(seed + 31), reducedMotion: still
    });
    // The storm's own clock, in seconds. It runs while the walk does.
    let clock = 0;
    let level = 0;
    let held = null;
    let struck = 0;
    // Where the light of the last stroke came from.
    let light = 0;

    /** One frame, `delta` seconds on. Returns the level, 0 to 1. */
    function sync(delta) {
        clock += Math.max(0, delta);
        level = Math.max(0, Math.min(1, updateLightning(held === null ? clock : held, lightning)));
        return level;
    }

    /** A stroke of the walk's: `{ bearing, side }`. It is seen from the next
     *  frame on. */
    function strike(stroke) {
        // What it shows is lit from the side the stroke is on, and from
        // over the visitor's shoulder: from where the channel itself is,
        // every one of them would be a black shape.
        light = stroke.bearing + stroke.side * config.flash.aside;
        struck += 1;
        forceStrike();
    }

    /** Nothing struck, for a new walk. */
    function reset() {
        resetLightning();
        clock = 0;
        level = 0;
        held = null;
        struck = 0;
    }

    /** Hold one stroke `seconds` after it began, for a picture: it is over
     *  in half a second, and cannot be caught by waiting. */
    function hold(seconds, stroke) {
        reset();
        strike(stroke);
        updateLightning(0, lightning);
        held = Math.max(0, seconds);
    }

    return { strike, sync, reset, hold, bearing: () => light, state: () => ({ level, struck, held }) };
}
