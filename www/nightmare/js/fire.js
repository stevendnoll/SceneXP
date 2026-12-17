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
 * FEEDING COSTS ATTENTION, AND NOTHING ELSE. A log goes on by facing the
 * fire and holding the action for two seconds, which keeps the flashlight
 * off whatever is behind the seat for that long. Letting go early costs
 * only the time. ONE HOLD IS ONE LOG: the action must be let go before the
 * next, because a second log put on by a thumb left down is wasted against
 * the cap, and on a middling night there is one log to spare.
 *
 * "FACING THE FIRE" IS WHAT A PERSON MEANS BY IT (`onFire`). The cone was
 * 14 degrees at first, and the view the night opens on, with the fire in
 * the lower middle of the picture, is 16 degrees off it. So the first
 * thing a visitor was asked to do could not be done from where they sat,
 * and nothing on the screen said why. The test that would have caught it
 * aimed the view at the fire's exact bearing, which is the one place a
 * visitor never is.
 *
 * A FIRE LET GO OUT IS NOT BACK AT ONE PRESS (PRD 5.3). A log on a dead
 * fire is owed to it and paid in over several seconds as it catches, so
 * the circle of light comes back slowly, and a second log put on while the
 * first is still catching waits its turn behind it.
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
        // Fuel a log is still to give: it was put on a dead fire, and is
        // catching.
        owed: 0,
        low: F.start < F.low,
        out: F.start <= 0
    };
}

/**
 * HOW FAR A KNOCK HAS DRAWN THE FIRE DOWN `age` seconds after it (config
 * `watch.caller.draw`): a share of the fire's circle, 0 to `most`, down
 * quickly, held, and back. It moves no fuel: the fire is as well fed after
 * it as before.
 */
export function drawnAt(age, D) {
    const ease = (k) => k * k * (3 - 2 * k);
    if (!(age >= 0)) return 0;
    if (age < D.fall) return D.most * ease(age / D.fall);
    if (age < D.fall + D.hold) return D.most;
    const left = 1 - (age - D.fall - D.hold) / D.rise;
    return left > 0 ? D.most * ease(left) : 0;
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

/** Whether a log could go on this moment: the view is on the fire, there
 *  is wood, and the action has been let go since the last one. */
export function canFeed(fire, view, C) {
    return fire.logs > 0 && !fire.spent && onFire(view, C);
}

/** Whether the fire has room for a whole log: none of it would be wasted
 *  against the cap. */
export function hasRoom(fire, F) {
    return fire.fuel + fire.owed <= 1 - F.log + 1e-9;
}

/**
 * Burn for `dt` seconds, and feed. `input` is `{ act, onFire }`: whether
 * the action is held and whether the view is on the fire. `burn` is seconds
 * from a full fire to a dead one, and `faster` the weather's multiplier.
 * Returns what happened, as events: `feeding` (a hold has begun), `fed`
 * (`{ fuel, logs, slow }`, `slow` for a log on a fire that was out),
 * `fire-low`, `fire-out`.
 */
export function stepFire(fire, input, dt, F, { burn, faster = 1 } = {}) {
    const events = [];
    // A log that is catching gives what it owes, a little at a time.
    if (fire.owed > 0) {
        const paid = Math.min(fire.owed, F.log * dt / F.catch);
        fire.owed -= paid;
        fire.fuel = Math.min(1, fire.fuel + paid);
    }
    if (fire.fuel > 0) {
        fire.fuel = Math.max(0, fire.fuel - dt * faster / burn);
        if (fire.fuel <= 0 && fire.owed <= 0 && !fire.out) {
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
            // On a dead fire, or behind a log that is still catching, it
            // is owed. On a live one it burns at once, and what a full
            // fire cannot hold is wasted.
            const slow = fire.out || fire.owed > 0;
            if (slow) fire.owed = Math.min(1, fire.owed + F.log);
            else fire.fuel = Math.min(1, fire.fuel + F.log);
            fire.feed = 0;
            fire.spent = true;
            fire.out = false;
            events.push({ type: 'fed', fuel: fire.fuel, logs: fire.logs, slow });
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
