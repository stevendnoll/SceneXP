// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * pickups.js - the weapon icons (PRD 11).
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock.
 *
 * THE SAME TIME AND THE SAME PLACE, EVERY RUN. An icon is one line of a
 * table in the config: a moment on the run clock, a bearing, a height over
 * the plain, a weapon. Nothing else decides it. Not what the titans are
 * doing, not the frame rate, not a random number, so a visitor who missed
 * the rockets at seventy seconds knows where to be looking next time. The
 * run clock is the rules' count of steps, which a pause stops.
 *
 * An icon is IN THE WORLD, a ball a few meters across hanging sixty meters
 * out, nearer than any titan stands. It is taken by a round, or on a touch
 * screen by a tap, which is a ray like any other but a more forgiving one.
 */

import { pointAt } from './field.min.js';

/** Where an icon hangs: `[x, y, z]`. */
export function iconPoint(entry, pickups) {
    const at = pointAt(entry.bearing, pickups.range);
    return [at.x, entry.height, at.z];
}

/** The icons of one run: the schedule, how far through it, and the live ones. */
export function createPickups(schedule) {
    return { schedule, next: 0, live: [] };
}

/**
 * One step: show what is due and retire what has hung too long. The
 * schedule is in time order (a test holds it), so this only ever looks at
 * the next line.
 */
export function stepPickups(state, time, pickups, events) {
    while (state.next < state.schedule.length && state.schedule[state.next].at <= time) {
        const entry = state.schedule[state.next];
        const point = iconPoint(entry, pickups);
        const icon = {
            id: state.next + 1,
            weapon: entry.weapon,
            bearing: entry.bearing,
            height: entry.height,
            point,
            shown: entry.at,
            until: entry.at + pickups.live
        };
        state.next += 1;
        state.live.push(icon);
        events.push({ type: 'icon-shown', id: icon.id, weapon: icon.weapon, point, seconds: pickups.live });
    }
    for (let i = state.live.length - 1; i >= 0; i--) {
        if (state.live[i].until <= time) {
            const [icon] = state.live.splice(i, 1);
            events.push({ type: 'icon-expired', id: icon.id, weapon: icon.weapon });
        }
    }
}

/** Where a ray enters a ball: the distance along it, or null. */
export function rayBall(origin, dir, center, radius) {
    const ox = origin[0] - center[0];
    const oy = origin[1] - center[1];
    const oz = origin[2] - center[2];
    const b = ox * dir[0] + oy * dir[1] + oz * dir[2];
    const c = ox * ox + oy * oy + oz * oz - radius * radius;
    const disc = b * b - c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const far = -b + root;
    if (far < 0) return null;
    return Math.max(0, -b - root);
}

/**
 * The nearest live icon a ray meets: `{ t, icon }`, or null. `generous`
 * widens every icon, for a finger.
 */
export function iconHit(origin, dir, state, pickups, generous = 1) {
    let best = null;
    for (const icon of state.live) {
        const t = rayBall(origin, dir, icon.point, (pickups.size / 2) * generous);
        if (t !== null && (!best || t < best.t)) best = { t, icon };
    }
    return best;
}

/** Take a live icon out of the air. Returns it, or null if it was not live. */
export function takeIcon(state, id, by, events) {
    const index = state.live.findIndex((icon) => icon.id === id);
    if (index === -1) return null;
    const [icon] = state.live.splice(index, 1);
    events.push({ type: 'icon-taken', id: icon.id, weapon: icon.weapon, by });
    return icon;
}
