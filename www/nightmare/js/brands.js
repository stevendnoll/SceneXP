// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * brands.js - a burning stick, thrown from the fire (config `brand`,
 * 2026-12-13). Pure: no THREE, no DOM. brandview.js draws it and stage.js
 * lights it, both from the list kept here.
 *
 * THE ONE THING A VISITOR DOES AHEAD OF THEM. Everything else at this fire
 * is an answer: a sound, and the light turned toward it. A stick thrown
 * out into the dark is a decision made before the sound: this side is
 * covered for the next while, so the flashlight can be somewhere else.
 * Steve, after playing whole nights without it: "the only strategy that I
 * can think of is making sure the wood lasts until dawn."
 *
 * IT IS LIGHT, AND SO IT NEEDS NO RULE OF ITS OWN. A stick that has landed
 * is one more light in the rule's sum (light.js `lightFrom`), solved from
 * the circle it is meant to hold, exactly as the fire is. Whatever stands
 * in that circle is held and nothing steps into it. It does NOT wear
 * anything down: only the flashlight does that (watchers.js).
 *
 * IT IS PAID FOR OUT OF THE FIRE. A stick takes `cost` of a full fire with
 * it, so the fire's own circle draws in a little as the stick's opens
 * somewhere else, and a fire burning low has none to spare. That is the
 * trade: light where it is wanted now, for light everywhere later.
 *
 * IT LANDS WHERE THE VISITOR IS LOOKING: where the line of sight meets the
 * ground, no nearer than `near` and no farther than a throw (`far`), and
 * then the nearest clear ground on that bearing, since a stick cannot lie
 * inside a trunk or under the tent. In the air it gives no light that
 * counts. Three quarters of a second is not long enough to plan round.
 */

import { standable } from './woods.min.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** How far out the line of sight meets the ground for a view, held inside
 *  what a throw can reach. A level view, or one raised, is a long throw. */
export function throwRange(view, C) {
    const B = C.brand;
    const reach = view.pitch < -1e-4 ? C.seat.eyeHeight / Math.tan(-view.pitch) : Infinity;
    return clamp(reach, B.near, B.far);
}

/** Whether a stick can lie at a spot: on open ground, and not in the fire
 *  it came from. */
function liesAt(x, z, C, woods) {
    if (Math.hypot(x - C.fire.at.x, z - C.fire.at.z) < C.watch.firePit) return false;
    return !woods || standable(x, z, woods, 0.25);
}

/**
 * Where a stick thrown from this view lands: `{ x, z }`, or null if there
 * is no clear ground on that bearing at all. The nearest clear ground to
 * where the view meets the ground, looking nearer first. `wanted` is how
 * far out it is thrown instead, for one thrown at something.
 */
export function landingFor(view, C, woods = null, wanted = null) {
    const B = C.brand;
    // (Thrown AT something, it comes down there, as near as a throw can:
    // `wanted` meters out, night.js `throwStick`.)
    const range = wanted === null ? throwRange(view, C) : Math.max(B.near, Math.min(B.far, wanted));
    const sin = Math.sin(view.yaw);
    const cos = Math.cos(view.yaw);
    for (let off = 0; off <= B.far - B.near + 1e-9; off += 0.25) {
        for (const r of off === 0 ? [range] : [range - off, range + off]) {
            if (r < B.near - 1e-9 || r > B.far + 1e-9) continue;
            if (liesAt(sin * r, -cos * r, C, woods)) return { x: sin * r, z: -cos * r };
        }
    }
    return null;
}

/** Where a stick leaves the hand: a little ahead of the visitor toward
 *  where it is going, to their left, and under the eye. */
export function handAt(view, C) {
    const sin = Math.sin(view.yaw);
    const cos = Math.cos(view.yaw);
    return { x: sin * 0.45 - cos * 0.2, y: C.seat.eyeHeight - 0.3, z: -cos * 0.45 - sin * 0.2 };
}

/** Why a stick cannot be thrown just now: `'low'` (the fire has none to
 *  spare), `'many'` (as many as may burn are burning), or null if it can. */
export function refusal(brands, fire, C) {
    const B = C.brand;
    if (fire.out || fire.fuel < B.least) return 'low';
    if (brands.length >= B.most) return 'many';
    return null;
}

/**
 * Throw one. `brands` is the night's list, `fire` its fire (fire.js), and
 * `view` where the visitor is looking. Returns the events: `thrown`
 * (`{ at, to }`, where it left the hand and where it will land), or
 * `refused` (`{ why }`). The fire pays as it leaves the hand.
 */
export function throwBrand(brands, fire, view, C, woods = null, wanted = null) {
    const why = refusal(brands, fire, C);
    if (why) return [{ type: 'refused', why }];
    const to = landingFor(view, C, woods, wanted);
    if (!to) return [{ type: 'refused', why: 'nowhere' }];
    const from = handAt(view, C);
    fire.fuel = Math.max(0, fire.fuel - C.brand.cost);
    const id = brands.reduce((most, brand) => Math.max(most, brand.id), 0) + 1;
    brands.push({ id, x: to.x, z: to.z, from, air: 0, landed: false, left: 0 });
    return [{ type: 'thrown', id, at: [from.x, from.y, from.z], to: [to.x, 0, to.z] }];
}

/** How far through its flight a stick is, 0 to 1. */
export function flightOf(brand, C) {
    return brand.landed ? 1 : clamp(brand.air / C.brand.flight, 0, 1);
}

/** Where a stick is this moment, `{ x, y, z }`: on its arc from the hand,
 *  or lying where it landed. */
export function brandAt(brand, C) {
    const B = C.brand;
    const t = flightOf(brand, C);
    if (t >= 1) return { x: brand.x, y: B.height, z: brand.z };
    const from = brand.from;
    return {
        x: from.x + (brand.x - from.x) * t,
        y: from.y + (B.height - from.y) * t + 4 * B.arc * t * (1 - t),
        z: from.z + (brand.z - from.z) * t
    };
}

/**
 * `dt` seconds for every stick: one in the air comes down, and one that
 * has landed burns. Returns the events: `landed` and `spent`, each with
 * the stick's `id` and its place `at`. A spent stick is taken off the
 * list.
 */
export function stepBrands(brands, dt, C) {
    const B = C.brand;
    const events = [];
    for (const brand of brands) {
        if (!brand.landed) {
            brand.air += dt;
            if (brand.air < B.flight) continue;
            brand.landed = true;
            brand.left = 1;
            events.push({ type: 'landed', id: brand.id, at: [brand.x, B.height, brand.z] });
            continue;
        }
        brand.left = Math.max(0, brand.left - dt / B.burn);
        if (brand.left <= 0) events.push({ type: 'spent', id: brand.id, at: [brand.x, B.height, brand.z] });
    }
    for (let i = brands.length - 1; i >= 0; i--) {
        if (brands[i].landed && brands[i].left <= 0) brands.splice(i, 1);
    }
    return events;
}

/** The sticks that are giving light, as the rule of light takes them:
 *  `[{ x, z, left }]`. */
export function burning(brands) {
    return brands.filter((brand) => brand.landed && brand.left > 0).map((brand) => ({ x: brand.x, z: brand.z, left: brand.left }));
}
