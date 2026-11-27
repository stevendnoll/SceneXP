// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stormview.js - the storm as it is seen: the rain round the eye, and the
 * lightning.
 *
 * THE LIGHTNING IS THE SHARED PART'S (shared/js/lightning-1.0.0.js, High
 * Water's). It owns the flash's shape, the bolts, and a hard floor under
 * the gap between flashes, with no flicker: a real stroke is several flashes
 * a twentieth of a second apart, which is the most hazardous rate there is.
 * WHEN a stroke falls is this game's (weather.js stepStorm), so the part's
 * own schedule is set to nothing and every stroke is asked for. And every
 * stroke asks the flash governor first (comfort.js). One that is refused is
 * dropped, not shown late.
 *
 * WHAT A FLASH DOES IS THE STAGE'S (stage.js setLook): this module reports
 * the flash's level, 0 to 1, and the stage brightens the fog and the sky
 * together and lets what stands in the fog show against them.
 *
 * THE RAIN IS NEAR THE LENS AND NOWHERE ELSE (PRD 7.4.2): thin lines in a
 * box of air round the eye, one draw. It takes the fog like everything else.
 * The box is round the seat, and goes with the camera where a lost run's
 * ending puts it down on the ground (`around`), turned the way it looks,
 * since the box reaches further ahead of the eye than behind it.
 */

import { initLightning, updateLightning, forceStrike, resetLightning } from '../../shared/js/lightning-1.0.0.min.js';
import { createStorm, stepStorm, rainStreaks, streakPositions } from './weather.min.js';
import { createGovernor, askFlash, resetGovernor } from './comfort.min.js';
import { seeded } from './skyline.min.js';

/**
 * The storm in the scene. `lightning` is the shared part's settings
 * (config.js TITAN_LIGHTNING). `calm` is reduced motion or the game's own
 * calmer effects: the part then makes each stroke one slow swell at a
 * fraction of the brightness.
 */
export function createStormView(scene, camera, config, lightning, { mobile = false, calm = false } = {}) {
    const W = config.weather;
    const R = W.rainfall;
    const streaks = rainStreaks(R, mobile ? R.mobile : R.count);
    const positions = new Float32Array(streaks.length * 6);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rain = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
        color: R.color, transparent: true, opacity: 0, depthWrite: false, fog: true
    }));
    rain.name = 'rain';
    rain.frustumCulled = false;
    rain.visible = false;
    scene.add(rain);

    const flash = { uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3(0, 1, 0) } };
    let storm = createStorm(W.strokes);
    const governor = createGovernor();
    // The bolts' shapes are drawn from a source of their own, so how a
    // channel happens to fork never moves when the next stroke falls.
    const bolt = initLightning(scene, camera, lightning, {
        sky: { uniforms: flash }, random: seeded(W.strokes.seed + 1), reducedMotion: calm
    });
    // The channel is light, and looks after its own fading.
    if (bolt && bolt.material) bolt.material.userData.selfFog = true;

    let level = 0;
    let raining = false;
    // How much rain is drawn, 0 to 1 (of `rainfall.opacity`), and the eye
    // its box is round when that is not the seat.
    let falling = 0;
    let placed = null;
    let held = null;
    let asked = 0;
    let refused = 0;
    // EACH STROKE DRAWN, FOR THE THUNDER (T8 round 2), until main.js takes
    // them (`takeHeard`). A stroke the flash governor refused is not drawn,
    // and so is not heard either.
    let heard = [];

    return {
        rain,
        bolt,
        flash,
        /**
         * One frame. `time` is the clock the storm runs on (the run's own),
         * `weather` what weather.js says of now, `released` how many titans
         * have set out, `strikeAt` when an air strike lands, or null, and
         * `around` where the eye is when it is not in the seat (`{ eye,
         * yaw }`), or null. Returns the flash's level, 0 to 1.
         */
        sync({ time, weather, released = 0, strikeAt = null, around = null }) {
            if (held !== null) {
                level = Math.max(0, Math.min(1, updateLightning(held, lightning)));
            } else {
                if (stepStorm(storm, { time, lightning: weather.lightning, released, strikeAt }, W.strokes)) {
                    asked += 1;
                    if (askFlash(governor, time, 'storm', config.comfort)) {
                        forceStrike();
                        heard.push({ kind: 'stroke' });
                    } else refused += 1;
                }
                level = Math.max(0, Math.min(1, updateLightning(time, lightning)));
            }
            const wet = weather.rain;
            raining = wet > 0.01;
            falling = raining ? wet : 0;
            rain.visible = raining;
            placed = around ? around.eye.slice() : null;
            if (around) {
                rain.position.set(around.eye[0], around.eye[1] - config.seat.eyeHeight, around.eye[2]);
                rain.rotation.y = -around.yaw;
            } else {
                rain.position.set(0, 0, 0);
                rain.rotation.y = 0;
            }
            if (raining) {
                streakPositions(streaks, time, R, config.seat.eyeHeight, positions);
                geometry.attributes.position.needsUpdate = true;
                rain.material.opacity = wet * R.opacity;
            }
            return level;
        },
        /**
         * Hold one stroke `seconds` after it began, for a capture: a stroke
         * lasts a third of a second and cannot be caught by waiting.
         */
        hold(seconds) {
            resetLightning();
            forceStrike();
            updateLightning(0, lightning);
            held = Math.max(0, seconds);
        },
        /** A new run: nothing struck, nothing counted. */
        reset() {
            storm = createStorm(W.strokes);
            resetGovernor(governor);
            if (held === null) resetLightning();
            level = 0;
            asked = 0;
            refused = 0;
            heard = [];
        },
        /** The strokes drawn since this was last asked, for the thunder. */
        takeHeard() {
            const out = heard;
            heard = [];
            return out;
        },
        state: () => ({ level, held, asked, refused, struck: storm.struck, raining, falling, around: placed })
    };
}
