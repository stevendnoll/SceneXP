// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * fire.js - the fire and its wood (PRD 5.3 and 5.4, PLANNING 7). Pure: no
 * THREE, no DOM. The fire is drawn by fireview.js and lit by stage.js, both
 * from the one number kept here.
 *
 * THE FIRE IS THE HEALTH BAR AND THE CLOCK. Its fuel runs from 1 to 0, its
 * circle of light follows the fuel (light.js circleOf), and the circle is
 * what holds a figure back. So nothing here knows about figures at all:
 * this file only burns, and is fed.
 *
 * FEEDING COSTS ATTENTION, AND NOTHING ELSE. A log goes on by looking at the
 * fire and holding the action for two seconds, which points the flashlight
 * at the ground in front of the seat for that long. Letting go early costs
 * only the time. ONE HOLD IS ONE LOG: the action must be let go before the
 * next, because a second log put on by a thumb left down is wasted against
 * the cap, and on a middling night there is one log to spare.
 */

/** A fire as the night begins: `F` is the config's `fuel`, `logs` how many
 *  are on the pile. */
export function createFire(F, logs) {
    return {
        fuel: F.start,
        logs,
        // How far a log has got toward being put on, 0 to 1.
        feed: 0,
        // The action has put a log on and has not been let go since.
        spent: false,
        low: F.start < F.low,
        out: F.start <= 0
    };
}

/** Where the fire is from the seat's eye, as a view: `{ yaw, pitch }`. */
export function fireAim(C) {
    const at = C.fire.at;
    const dy = at.y - C.seat.eyeHeight;
    return { yaw: Math.atan2(at.x, -at.z), pitch: Math.atan2(dy, Math.hypot(at.x, at.z)) };
}

/** The angle between two views, in radians. */
export function between(a, b) {
    const dot = Math.sin(a.pitch) * Math.sin(b.pitch)
        + Math.cos(a.pitch) * Math.cos(b.pitch) * Math.cos(a.yaw - b.yaw);
    return Math.acos(Math.max(-1, Math.min(1, dot)));
}

/** Whether a view is on the fire: within the feeding cone of it. */
export function onFire(view, C) {
    return between(view, fireAim(C)) <= C.fuel.feed.cone;
}

/**
 * Burn for `dt` seconds, and feed. `input` is `{ act, onFire }`: whether
 * the action is held and whether the view is on the fire. `burn` is seconds
 * from a full fire to a dead one, and `faster` the weather's multiplier.
 * Returns what happened, as events: `feeding` (a hold has begun), `fed`
 * (`{ fuel, logs }`), `fire-low`, `fire-out`.
 */
export function stepFire(fire, input, dt, F, { burn, faster = 1 } = {}) {
    const events = [];
    if (fire.fuel > 0) {
        fire.fuel = Math.max(0, fire.fuel - dt * faster / burn);
        if (fire.fuel <= 0 && !fire.out) {
            fire.out = true;
            events.push({ type: 'fire-out' });
        }
    }
    if (!input.act) fire.spent = false;
    const feeding = Boolean(input.act && input.onFire && fire.logs > 0 && !fire.spent);
    if (feeding) {
        if (fire.feed === 0) events.push({ type: 'feeding' });
        fire.feed = Math.min(1, fire.feed + dt / F.feed.seconds);
        if (fire.feed >= 1) {
            fire.logs -= 1;
            // What a full fire cannot hold is wasted.
            fire.fuel = Math.min(1, fire.fuel + F.log);
            fire.feed = 0;
            fire.spent = true;
            fire.out = false;
            events.push({ type: 'fed', fuel: fire.fuel, logs: fire.logs });
        }
    } else {
        // Let go early: nothing is kept.
        fire.feed = 0;
    }
    const low = fire.fuel > 0 && fire.fuel < F.low;
    if (low && !fire.low) events.push({ type: 'fire-low' });
    fire.low = low;
    return events;
}
