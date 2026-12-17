// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stormview.js - the lightning, as it is seen (PRD 4.5, TASKS N5).
 *
 * THE SHARED PART OWNS THE FLASH (shared/js/lightning-1.0.0.js, High
 * Water's, by way of Ember Titans): how it rises and dies, the channel and
 * its branches, and a hard floor under the gap between two. It has no
 * flicker in it. WHEN a stroke falls is the night's (night.js, weather.js),
 * which has already asked the flash governor, so the part's own schedule is
 * set to nothing and every stroke is asked for (`strike`).
 *
 * WHAT COMES OUT IS ONE NUMBER, the level this frame, 0 to 1. The stage
 * lights the woods with it (stage.js `setFlash`) and the night holds its
 * figures by it (night.js `lightState`): the same number, in the same
 * frame, so whoever is seen in the flash is held by it.
 *
 * THE CHANNEL IS TURNED TO WHERE THE STROKE FELL. The part draws one ahead
 * of a camera that never turns, down the negative Z axis. This view turns
 * all the way round, so the mesh is turned about the seat by what is left
 * between that and the stroke's own bearing. Every ribbon of it still
 * faces the eye, because the eye is on the axis it turns about.
 *
 * ONE LIGHT, NOT TWO. The part makes a light of its own, and a light in the
 * scene costs every surface whether it is lit or not. The stage already has
 * the flash's, which is the rule's, so the part's is never put in
 * (`without`).
 *
 * FOR A VISITOR WHO ASKS FOR LESS MOTION (`still`) the part makes each
 * stroke one slow swell at under a third of the brightness. It still shows
 * them, and it still holds them.
 */

import { initLightning, updateLightning, forceStrike, resetLightning } from '../../shared/js/lightning-1.0.0.min.js';
import { seeded } from './woods.min.js';

/** The scene, to the part, as somewhere its light cannot be put. */
export function without(scene, name) {
    return {
        add: (thing) => { if (thing.name !== name) scene.add(thing); },
        remove: (thing) => scene.remove(thing)
    };
}

/**
 * The storm in the scene. `lightning` is the shared part's settings
 * (config.js NIGHTMARE_LIGHTNING). Returns `{ strike, sync, hold, reset,
 * state, bolt }`.
 */
export function createStormView(scene, camera, config, lightning, { still = false, seed = 1 } = {}) {
    const F = config.flash;
    // Where the part says its own stroke is, as a plain place.
    const from = { x: 0, y: 1, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
    const bolt = initLightning(without(scene, 'lightningFlash'), camera, lightning, {
        sky: { uniforms: { uFlash: { value: 0 }, uFlashDir: { value: from } } },
        random: seeded(seed + 31), reducedMotion: still
    });
    // The storm's own clock, in seconds. It runs while the night does.
    let clock = 0;
    let level = 0;
    let held = null;
    let struck = 0;
    // Where the stroke fell, and where its light comes from.
    let bearing = 0;
    let light = F.bearing;

    /** One frame, `delta` seconds on. Returns the level, 0 to 1. */
    function sync(delta) {
        clock += Math.max(0, delta);
        level = Math.max(0, Math.min(1, updateLightning(held === null ? clock : held, lightning)));
        // Turned by whatever the part's own bearing leaves over.
        if (bolt && level > 0) bolt.rotation.y = -(bearing - Math.atan2(from.x, -from.z));
        return level;
    }

    /** A stroke of the night's: `{ bearing, side }` (night.js). It is seen
     *  from the next frame on. */
    function strike(stroke) {
        bearing = stroke.bearing;
        // What it shows is lit from the side the stroke is on, and from
        // over the visitor's shoulder: from where the channel itself is,
        // every one of them would be a black shape.
        light = stroke.bearing + (stroke.side || 1) * F.aside;
        struck += 1;
        forceStrike();
    }

    /** Nothing struck, for a new night. */
    function reset() {
        resetLightning();
        clock = 0;
        level = 0;
        held = null;
        struck = 0;
    }

    /** Hold one stroke `seconds` after it began, for a capture: it is over
     *  in half a second, and cannot be caught by waiting. */
    function hold(seconds, stroke) {
        reset();
        strike(stroke);
        updateLightning(0, lightning);
        held = Math.max(0, seconds);
    }

    return {
        bolt, strike, sync, reset, hold,
        bearing: () => light,
        state: () => ({ level, struck, held, bearing, light })
    };
}
