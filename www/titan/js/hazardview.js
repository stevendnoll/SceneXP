// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * hazardview.js - the airliners and fuel trucks that can be set off, as they
 * are seen: alight once hit, the fireball and the pall when one goes up,
 * and the wreck that burns on afterward.
 *
 * NONE OF THIS DECIDES ANYTHING. The rules (hazards.js, sim.js) say what is
 * alight, what went up and where, and this draws it. What is left of a
 * jet or a truck is the world's own flattened shape (world.js), put there
 * by the page when the rules say so.
 *
 * TWO POOLS OF ITS OWN (effects.js createBursts), as the strike has, so a
 * fire never takes a spark from the gun: lights ADDED to the frame (flame,
 * fireball, the flash at its heart) and smoke TAKEN AWAY from it (the
 * pall, and the smoke off anything burning). Under calmer effects there is
 * no flash at the heart of a blast.
 *
 * WHAT BURNS IS PUT OUT ON THE RUN CLOCK, not the frame's: so many flames
 * and puffs a second, counted from the time each began (as the ambient
 * fires are), so a pause stops them and a slow phone shows as many. A
 * phone shows about half (`mobile`). Each flame's place along the thing is
 * a hash of the hazard and its count, so the same run burns the same way.
 */

import { createBursts } from './effects.min.js';

const frac = (v) => v - Math.floor(v);
/** A number in [0, 1) from two whole numbers: the same pair, the same number. */
export function hashOf(a, b) {
    return frac(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
}

/**
 * Where the `count`th flame of a hazard shows: somewhere along its length
 * (a share `spread` of it either side of its middle), on top of it. `size`
 * is `[length, height]` of what burns, and `turn` its turn about y.
 */
export function flameSpot(hazard, count, size, spread) {
    const along = (hashOf(hazard.id, count) - 0.5) * size[0] * spread;
    const c = Math.cos(hazard.turn || 0);
    const s = Math.sin(hazard.turn || 0);
    return [hazard.x + along * c, size[1] * (0.7 + 0.5 * hashOf(count, hazard.id)), hazard.z - along * s];
}

/** How many of something one every `every` seconds have been due in the
 *  `seconds` since it began: one at once, and one each `every` after. */
export function dueBy(seconds, every) {
    if (!(seconds >= 0) || !(every > 0)) return 0;
    return 1 + Math.floor(seconds / every + 1e-9);
}

/** How large what burns is: `[length, height]`, from the world's sizes. */
export function sizeOf(kind, world) {
    if (kind === 'airliner') return [world.airliner.length, world.airliner.belly + world.airliner.body];
    if (kind === 'tank') return [world.tank.across, world.tank.height + world.tank.cap];
    return [world.truck.length, world.truck.height];
}

/** Whether a kind goes up big: an airliner or a tank, and not a truck. */
export function goesUpBig(kind) {
    return kind !== 'truck';
}

/** How strongly a wreck still burns `age` seconds after it went up: fully,
 *  then dying away over the last `fade` share of `seconds`, then out. */
export function wreckStrength(age, wreck) {
    if (!(age >= 0) || age >= wreck.seconds) return 0;
    const from = wreck.seconds * (1 - wreck.fade);
    if (age <= from) return 1;
    return 1 - (age - from) / (wreck.seconds - from);
}

/**
 * The view. `config.hazardView` is how it looks and `config.world` how big
 * each thing is. `mobile` thins every fire to the phone's share.
 */
export function createHazardView(scene, config, { mobile = false } = {}) {
    const V = config.hazardView;
    const world = config.world;
    const glow = createBursts(scene, config, { kinds: V.glow, size: V.glow.pool, name: 'hazard-glow' });
    const dark = createBursts(scene, config, { kinds: V.dark, size: V.dark.pool, name: 'hazard-smoke', dark: true });
    const thin = mobile ? 1 / V.mobile : 1;

    // What burns, by hazard id: `{ kind, from, flames, puffs, wreck }`,
    // `from` the run clock it caught at, `wreck` whether it has gone up.
    const fires = new Map();
    let shown = { flames: 0, puffs: 0, blasts: 0, swells: 0 };

    /** A hazard caught alight at `time`, the run clock. */
    function lit(hazard, time) {
        if (fires.has(hazard.id)) return;
        fires.set(hazard.id, { hazard, from: time, flames: 0, puffs: 0, wreck: false });
    }

    /** A hazard went up at `time`: its blast, and its wreck burning on. One
     *  the flash governor refused (`bright` false) swells, with no flash at
     *  its heart, and so does every one under calmer effects. */
    function blow(hazard, point, time, { calm = false, bright = true } = {}) {
        // An airliner or a tank goes up big, and a truck smaller.
        const big = goesUpBig(hazard.kind);
        const swell = calm || !bright;
        glow.burst(point, (big ? 'fireballBig' : 'fireball') + (swell ? 'Swell' : ''));
        if (!swell) glow.burst(point, 'core');
        dark.burst([point[0], point[1] + 4, point[2]], big ? 'pallBig' : 'pall');
        shown.blasts += 1;
        if (swell) shown.swells += 1;
        fires.set(hazard.id, { hazard, from: time, flames: 0, puffs: 0, wreck: true });
    }

    /** A hazard put out: a foot came down on it. */
    function out(id) {
        fires.delete(id);
    }

    /**
     * Put out this frame's flames and smoke, on the run clock `time`. A
     * hazard the rules no longer have burning (crushed) is put out.
     */
    function sync(time) {
        for (const [id, fire] of fires) {
            const state = fire.hazard.state;
            if (!fire.wreck && state !== 'burning') {
                // Gone up is drawn by `blow`, and anything else is out.
                if (state !== 'blown') fires.delete(id);
                continue;
            }
            const age = time - fire.from;
            const strength = fire.wreck ? wreckStrength(age, V.wreck) : 1;
            if (fire.wreck && strength <= 0) {
                fires.delete(id);
                continue;
            }
            const look = fire.wreck ? V.wreck : V.burning;
            const big = goesUpBig(fire.hazard.kind);
            const size = sizeOf(fire.hazard.kind, world);
            const flames = dueBy(age, look.flicker * thin);
            for (; fire.flames < flames; fire.flames++) {
                // A dying wreck shows fewer, and fewer still as it dies.
                if (hashOf(fire.flames, fire.hazard.id + 17) > strength) continue;
                glow.burst(flameSpot(fire.hazard, fire.flames, size, V.spread), big ? 'flameBig' : 'flame');
                shown.flames += 1;
            }
            const puffs = dueBy(age, look.smoke * thin);
            for (; fire.puffs < puffs; fire.puffs++) {
                if (hashOf(fire.puffs + 101, fire.hazard.id) > strength) continue;
                const at = flameSpot(fire.hazard, fire.puffs + 1000, size, V.spread);
                dark.burst([at[0], at[1] + 2, at[2]], big && fire.wreck ? 'smokeBig' : 'smoke');
                shown.puffs += 1;
            }
        }
    }

    function update(delta, eye) {
        glow.update(delta, eye);
        dark.update(delta, eye);
    }

    /** Everything out, for a new run. */
    function clear() {
        fires.clear();
        glow.clear();
        dark.clear();
        shown = { flames: 0, puffs: 0, blasts: 0, swells: 0 };
    }

    return {
        glow, dark, lit, blow, out, sync, update, clear,
        /** For the tests and `?stats`: what is burning and what has been shown. */
        state: () => ({
            burning: [...fires.values()].filter((fire) => !fire.wreck).length,
            wrecks: [...fires.values()].filter((fire) => fire.wreck).length,
            glows: glow.active(),
            smoke: dark.active(),
            ...shown
        })
    };
}
