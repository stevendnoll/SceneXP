// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * finaleview.js - what only the endings draw (TASKS T9c): a lost run's
 * dark. How dark it is at a moment is finale.js's (lostAt `shade`); this
 * file only puts it on the screen.
 *
 * THE DARK is a page element over the canvas and under the HUD, the Skip
 * button and the cards (`#ending-shade`): its opacity is how dark the
 * frame is, so the end card arrives over it and nothing is laid out again.
 * Shown only while it darkens anything at all. Decoration: hidden from a
 * screen reader.
 */

/**
 * The endings' own things. `shade` is the page's dark element (it may be
 * missing: nothing is drawn).
 *
 *   shadeTo(opacity)   how dark the frame is, 0 to 1
 *   reset()            none of it shown
 *   state()            `{ shade }`, as last asked
 */
export function createFinaleView({ shade = null } = {}) {
    let dark = 0;

    function shadeTo(opacity) {
        dark = Math.max(0, Math.min(1, Number(opacity) || 0));
        if (!shade) return;
        const on = dark > 0.001;
        shade.classList.toggle('visible', on);
        if (on) shade.style.opacity = dark.toFixed(3);
    }

    return {
        shadeTo,
        reset: () => shadeTo(0),
        state: () => ({ shade: dark })
    };
}
