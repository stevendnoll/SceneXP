// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * handview.js - the hand that puts the log on (config `hand`, 2026-12-13).
 *
 * UNTIL NOW NOBODY WAS SEEN TO DO ANYTHING AT THIS FIRE. A ring filled, the
 * pile was a log shorter and the flames were taller. Steve, after playing
 * whole nights: "it just isn't very fun or immersive." A visitor who never
 * sees a hand is watching a camp, not sitting in one.
 *
 * IT IS THE HOLD, DRAWN. The hand is as far out as the log has got toward
 * going on (fire.js `feed`), so it and the dial on the fire are one thing
 * said twice: hold, and the hand goes out with the log, and let go early
 * and it comes back with it. Nothing here decides anything. When the hold
 * is done (`fed`) the log leaves the hand and falls to the flames, and the
 * hand goes back empty.
 *
 * THE LEFT HAND, since the flashlight is in the right. A sleeve from the
 * visitor's own side, which is under every view, to a hand with a log
 * under it. No fingers are drawn: it is seen for two seconds, by
 * firelight, a meter away.
 *
 * IT IS SEEN BY THE FIRE'S GLOW (`hand.glow`). The hand is over the fire
 * and looked at from above, so the side that is seen faces away from the
 * only light there is: lit by the scene alone it was a black shape (the
 * first preview). Each part shows a share of its own color, by how well
 * the fire is burning, and next to none with the fire out.
 *
 * PICTURE ONLY. It casts no shadow into the beam and is no part of the
 * rule of light.
 */

import { logGeometry } from './woodsview.min.js';

/** GLSL's smoothstep, from 0 to 1. */
function ease(t) {
    const k = Math.max(0, Math.min(1, t));
    return k * k * (3 - 2 * k);
}

/**
 * Where the hand is with the log `out` of the way to the fire, 0 to 1:
 * `{ x, y, z }`, eased at both ends and lifted a little in the middle. `H`
 * is the config's `hand`.
 */
export function handAt(out, H) {
    const k = ease(out);
    return {
        x: H.rest.x + (H.over.x - H.rest.x) * k,
        y: H.rest.y + (H.over.y - H.rest.y) * k + H.lift * Math.sin(Math.PI * k),
        z: H.rest.z + (H.over.z - H.rest.z) * k
    };
}

/** How much of its own color the hand shows, 0 to 1, for a fire with
 *  `fuel` in it: never quite nothing, so a log put on a dead fire is still
 *  put on by somebody. `H` is the config's `hand`. */
export function glowOf(fuel, H) {
    const k = Math.sqrt(Math.max(0, Math.min(1, fuel || 0)));
    return H.glow.least + (1 - H.glow.least) * k;
}

/**
 * Where a tossed log is `t` seconds after it left the hand, from `from` to
 * the fire at `to`: `{ x, y, z, done }`. `H` is the config's `hand`.
 */
export function tossAt(t, from, to, H) {
    const k = Math.max(0, Math.min(1, t / H.toss));
    return {
        x: from.x + (to.x - from.x) * k,
        y: from.y + (to.y - from.y) * k + 4 * H.arc * k * (1 - k),
        z: from.z + (to.z - from.z) * k,
        done: k >= 1
    };
}

/**
 * The hand in the scene. `update(dt, { feed, fed, fuel })` each frame:
 * `feed` is how far the hold has got, 0 to 1 (fire.js), `fed` whether a
 * log has just gone on, and `fuel` how well the fire is burning, which is
 * what the hand is seen by. Returns `{ group, sleeve, palm, log, state,
 * update, reset }`.
 */
export function createHandView(scene, config) {
    const H = config.hand;
    const P = config.camp.woodpile;
    const F = config.fire.at;
    const group = new THREE.Group();
    group.name = 'hand';
    group.visible = false;

    // The sleeve: one unit long down its own -z, from the wrist at its
    // origin back toward the visitor, and stretched to reach them.
    const cloth = new THREE.MeshLambertMaterial({ color: H.sleeve.color, dithering: true });
    const tube = new THREE.CylinderGeometry(H.sleeve.radius[1], H.sleeve.radius[0], 1, 7);
    tube.rotateX(Math.PI / 2);
    tube.translate(0, 0, -0.5);
    const sleeve = new THREE.Mesh(tube, cloth);
    sleeve.name = 'sleeve';
    group.add(sleeve);

    // The hand, ahead of the wrist, palm down over the log.
    const skin = new THREE.MeshLambertMaterial({ color: H.palm.color, dithering: true });
    const palm = new THREE.Mesh(new THREE.BoxGeometry(H.palm.width, H.palm.thick, H.palm.length), skin);
    palm.name = 'palm';
    palm.position.set(0, 0, H.palm.length / 2);
    group.add(palm);
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(H.palm.thick, H.palm.thick, H.palm.length * 0.6), skin);
    thumb.name = 'thumb';
    thumb.position.set(H.palm.width / 2 + H.palm.thick * 0.3, -H.palm.thick * 0.6, H.palm.length * 0.45);
    group.add(thumb);

    // The log: one of the pile's own, held across the hand, and its own
    // thing in the scene once it has left it.
    const wood = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, dithering: true });
    const lying = logGeometry(config);
    lying.rotateZ(Math.PI / 2);
    const log = new THREE.Mesh(lying, wood);
    log.name = 'log-in-hand';
    log.visible = false;
    scene.add(log);

    // How far out the hand is, whether it holds a log, and a log in the
    // air: seconds since it left the hand, and where from.
    // `landed` is whether it came down in the fire on this very frame.
    const state = { out: 0, holding: false, tossed: null, landed: false };
    const anchor = new THREE.Vector3(H.anchor.x, H.anchor.y, H.anchor.z);
    const under = P.radius + H.palm.thick / 2;
    const lit = [[cloth, H.sleeve.color, H.glow.sleeve], [skin, H.palm.color, H.glow.palm], [wood, P.color, H.glow.log]];
    // The glow's color: white, taken `warm` of the way to the fire's own.
    const tint = new THREE.Color(0xffffff).lerp(new THREE.Color(config.fire.color), H.glow.warm);
    let glowing = null;

    function update(dt, { feed = 0, fed = false, fuel = 1 } = {}) {
        // By the fire's glow, redone only when the fire has changed.
        const glow = Math.round(glowOf(fuel, H) * 50) / 50;
        if (glow !== glowing) {
            glowing = glow;
            for (const [material, color, share] of lit) material.emissive.setHex(color).multiply(tint).multiplyScalar(share * glow);
        }
        state.landed = false;
        if (fed) {
            // IT GOES ON: from where the hand is, to the fire.
            const from = handAt(1, H);
            state.tossed = { t: 0, from: { x: from.x, y: from.y - under, z: from.z + H.palm.length / 2 } };
            state.holding = false;
            state.out = 1;
        } else if (feed > 0) {
            state.out = Math.max(state.out, feed);
            state.holding = true;
        } else if (state.out > 0) {
            state.out = Math.max(0, state.out - dt / H.back);
            if (state.out <= 0) state.holding = false;
        }

        group.visible = state.out > 0;
        if (group.visible) {
            const at = handAt(state.out, H);
            group.position.set(at.x, at.y, at.z);
            // Along the line from the visitor's side to the hand.
            const reach = Math.hypot(at.x - anchor.x, at.y - anchor.y, at.z - anchor.z) || 1;
            group.lookAt(at.x * 2 - anchor.x, at.y * 2 - anchor.y, at.z * 2 - anchor.z);
            sleeve.scale.set(1, 1, reach);
        }

        if (state.tossed) {
            state.tossed.t += dt;
            const at = tossAt(state.tossed.t, state.tossed.from, { x: F.x, y: F.y, z: F.z }, H);
            log.position.set(at.x, at.y, at.z);
            log.rotation.set(state.tossed.t * 5, 0.4, 0);
            log.visible = !at.done;
            state.landed = at.done;
            if (at.done) state.tossed = null;
        } else if (state.holding && group.visible) {
            const at = handAt(state.out, H);
            log.position.set(at.x, at.y - under, at.z + H.palm.length / 2);
            log.rotation.set(0, 0.4, 0);
            log.visible = true;
        } else {
            log.visible = false;
        }
        return state.out;
    }

    /** Put the hand away at once, for a new night. */
    function reset() {
        state.out = 0;
        state.holding = false;
        state.tossed = null;
        state.landed = false;
        group.visible = false;
        log.visible = false;
    }

    scene.add(group);
    return { group, sleeve, palm, log, state, update, reset };
}
