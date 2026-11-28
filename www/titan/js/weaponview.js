// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * weaponview.js - the weapon icons, and the rockets' own fire (PRD 11,
 * TASKS T4).
 *
 * THE RULES DECIDE, AND THIS ONLY SHOWS. pickups.js says when an icon is up
 * and what took it, sim.js flies the rockets and says what every shot hurt.
 * Nothing here can take an icon or hurt a titan. Until T4 these were three
 * plain stand-ins in effects.js: an octahedron for any icon and a box for a
 * rocket.
 *
 * AN ICON IS AN EMBLEM INSIDE A RING, in the world, where the rules score
 * it. The ring is as wide as the ball a round has to meet, so what is seen
 * is what can be hit, and it is a row of marks that go out one by one as the
 * icon's ten seconds run (PRD 11.2.4). The emblem turns, the ring faces the
 * eye. The emblem is a rocket on its fins. (There were three, told apart by
 * shape, until the flak cannon and the lance were retired on Steve's QA of
 * 2026-11-25: the rockets were the fun.)
 *
 * A ROCKET'S SIGNATURE (PRD 11.3): a body with a flame behind it, a glow at
 * its tail and a trail of smoke, flying slowly enough to be watched, and a
 * blast where it lands. One that lands on a titan burns on there, and smoke
 * climbs off where it struck (`struck`; the armor it knocks off is
 * titanview.js's, and the stone it breaks off is main.js's to throw).
 *
 * A ROCKET IS FOLLOWED BY ITS GLOW. From behind the gun it flies straight
 * away and is seen end on: half a meter of rocket, which two hundred meters
 * out is one pixel. (The same thing that made a tracer need its dot, and an
 * air strike's blasts need to cross the view.) So each rocket carries a
 * soft light at its tail with a floor of angle and a floor against the fog,
 * and that is what the visitor leads a titan with.
 *
 * A ROCKET LEAVES THE MUZZLE, NOT THE EYE. The rules fly it from the eye,
 * so that what the reticle is on is what it hits. Drawn from there it would
 * be born inside the camera. It is drawn a little under that line and joins
 * it over its first thirty meters, and is not drawn at all for its first
 * few (`rocketShown`).
 *
 * THE TRAIL IS LAID BY DISTANCE FLOWN, NOT BY TIME: a puff for every so many
 * meters of the rules' own count. So a pause lays none, a slow frame lays
 * the ones it owes, and the trail is the same on every screen.
 *
 * SMOKE IS TAKEN AWAY FROM THE FRAME, as the air strike's is (effects.js
 * createBursts, a `dark` pool), because added light hardly shows on pale
 * fog.
 *
 * The pure pieces are at the top and are tested as numbers. The view is at
 * the bottom.
 */

import { visibility } from './field.min.js';
import { billboardMatrix, glowTexture, createBursts } from './effects.min.js';

// ---- As numbers ---------------------------------------------------------------------

/**
 * How many of an icon's ring marks are still lit with `left` seconds of its
 * `live` to go, out of `count`: all of them as it appears, none as it
 * leaves, and never none while any time is left.
 */
export function ticksLeft(left, live, count) {
    if (!(left > 0) || !(live > 0)) return 0;
    return Math.min(count, Math.ceil(left / live * count - 1e-9));
}

/**
 * Where the `index`th of `count` ring marks sits, in the ring's own plane:
 * `{ x, y, turn }`. The first is at the top and they run clockwise as the
 * visitor sees them, so the lit arc shrinks back toward twelve o'clock.
 * `turn` is the rotation about the ring's axis that stands a mark on its
 * radius.
 */
export function tickAt(index, count, radius) {
    const angle = index / count * Math.PI * 2;
    return { x: Math.sin(angle) * radius, y: Math.cos(angle) * radius, turn: -angle };
}

/**
 * Where a rocket is drawn: `{ pos, dir }`, or null while it is too near the
 * gun to be drawn at all. `rocket` is the rules' own `{ pos, dir, flown }`.
 */
export function rocketShown(rocket, look) {
    if (!(rocket.flown >= look.from)) return null;
    const under = look.drop * Math.max(0, 1 - rocket.flown / look.join);
    return { pos: [rocket.pos[0], rocket.pos[1] - under, rocket.pos[2]], dir: rocket.dir };
}

/**
 * How a rocket's glow is drawn from `distance` meters: `{ size, strength }`.
 * Its own size up close, a floor of angle far off, and the fog's curve with
 * a floor of its own, since it is a light.
 */
export function rocketGlow(distance, config) {
    const glow = config.weaponView.rocket.glow;
    return {
        size: Math.max(glow.size, glow.minAngle * distance),
        strength: Math.max(glow.floor, visibility(distance, config.fog))
    };
}

/**
 * The puffs of trail a rocket owes for flying from `before` meters to
 * `flown`: the distances, counted back from where it is now, at which each
 * was laid. One for every `trailEvery` meters past `trailFrom`.
 */
export function trailOwed(before, flown, look) {
    const out = [];
    // No allowance for rounding here. The test below it (`mark > before`)
    // is exact, and an allowance skipped the puff whenever a rocket's count
    // of meters came out a hair short of a mark.
    const first = Math.max(0, Math.ceil((before - look.trailFrom) / look.trailEvery));
    for (let k = first; look.trailFrom + k * look.trailEvery <= flown; k++) {
        const mark = look.trailFrom + k * look.trailEvery;
        if (mark > before) out.push(flown - mark);
    }
    return out;
}

/** The weapons an icon can give, in the order the config lists them. */
export const PICKUPS = Object.freeze(['rockets']);

// ---- The view -----------------------------------------------------------------------

/**
 * The icons and the weapons' fire, drawn into `scene`.
 *
 *   sync(now, delta, eye)   once a frame: `now` is `{ icons, rockets, time }`
 *                           from the rules, `delta` the seconds the emblems
 *                           turn by (none while paused), `eye` the camera
 *   blast(point)            a rocket burst there
 *   struck(point)           and it burst on a titan: fire and smoke climb
 *                           off the face it struck
 *   update(delta, eye)      grow and fade what has been lit
 *   clear()                 a new run
 *   warm(on)                everything shown for the frame the shaders are
 *                           compiled on, then put away
 *   state()                 `{ icons, ticks, turn, rockets, bursts, lit }`,
 *                           `lit` the bursts that glow (of `bursts`)
 */
export function createWeaponView(scene, config) {
    const look = config.weaponView;
    const fog = config.fog;
    const group = new THREE.Group();
    group.name = 'weapons';
    const cube = new THREE.BoxGeometry(1, 1, 1);

    /** A box of a size at a place, from the one cube. */
    function box(part, material, name) {
        const mesh = new THREE.Mesh(cube, material);
        mesh.name = name;
        mesh.scale.set(part.size[0], part.size[1], part.size[2]);
        mesh.position.set(part.at[0], part.at[1], part.at[2]);
        return mesh;
    }

    // ---- The icons: two, though the schedules never have two up at once.
    const iconMaterial = new THREE.MeshBasicMaterial({ color: look.icon.color });
    const radius = config.pickups.size / 2;
    const icons = [];
    for (let i = 0; i < 2; i++) {
        const icon = new THREE.Group();
        icon.name = 'icon';
        const spinner = new THREE.Group();
        spinner.name = 'icon-emblems';
        const emblems = {};
        for (const weapon of PICKUPS) {
            const spec = look.icon.emblems[weapon];
            const emblem = new THREE.Group();
            emblem.name = `emblem-${weapon}`;
            emblem.rotation.z = spec.lean;
            for (const part of spec.parts) emblem.add(box(part, iconMaterial, `emblem-${weapon}-part`));
            emblem.visible = false;
            spinner.add(emblem);
            emblems[weapon] = emblem;
        }
        icon.add(spinner);
        const ring = new THREE.Group();
        ring.name = 'icon-ring';
        const ticks = [];
        for (let k = 0; k < look.icon.ring.ticks; k++) {
            const at = tickAt(k, look.icon.ring.ticks, radius);
            const tick = box({ size: look.icon.ring.tick, at: [at.x, at.y, 0] }, iconMaterial, 'icon-tick');
            tick.rotation.z = at.turn;
            ring.add(tick);
            ticks.push(tick);
        }
        icon.add(ring);
        icon.visible = false;
        group.add(icon);
        icons.push({ group: icon, spinner, emblems, ring, ticks });
    }

    // ---- The rockets: as many as a load holds.
    const rocketMaterial = new THREE.MeshBasicMaterial({ color: look.rocket.color });
    const flameMaterial = new THREE.MeshBasicMaterial({ color: look.rocket.flameColor });
    const rockets = [];
    for (let i = 0; i < config.weapons.rockets.shots; i++) {
        const rocket = new THREE.Group();
        rocket.name = 'rocket';
        // Nose toward +Z, which `lookAt` points down the flight.
        rocket.add(box({ size: look.rocket.body, at: [0, 0, 0] }, rocketMaterial, 'rocket-body'));
        // Its flame sunk a little into its body, so no face of one lies on a
        // face of the other.
        rocket.add(box({
            size: look.rocket.flame, at: [0, 0, -(look.rocket.body[2] + look.rocket.flame[2]) / 2 + look.rocket.sink]
        }, flameMaterial, 'rocket-flame'));
        rocket.visible = false;
        group.add(rocket);
        rockets.push(rocket);
    }
    scene.add(group);

    // ---- A glow at each rocket's tail: soft squares that face the eye,
    // added to the frame, with their own fog.
    const glowLook = look.rocket.glow;
    const flareMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    flareMaterial.userData.selfFog = true;
    const flares = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), flareMaterial, rockets.length);
    flares.name = 'rocket-glow';
    flares.frustumCulled = false;
    flares.renderOrder = 1001;
    const flareColor = new THREE.Color(glowLook.color);
    const flareMatrix = new THREE.Matrix4();
    const flareTint = new THREE.Color();
    const hideFlare = (index) => {
        flareMatrix.makeScale(0, 0, 0);
        flares.setMatrixAt(index, flareMatrix);
    };
    for (let i = 0; i < rockets.length; i++) {
        hideFlare(i);
        flares.setColorAt(i, flareTint.setRGB(0, 0, 0));
    }
    flares.instanceMatrix.needsUpdate = true;
    scene.add(flares);

    // ---- What glows, and what smokes.
    const glow = createBursts(scene, config, { kinds: look.glow, size: look.glow.pool, name: 'weapon-glow' });
    const dark = createBursts(scene, config, { kinds: look.dark, size: look.dark.pool, name: 'weapon-smoke', dark: true });

    // How far each rocket in the air had flown when its trail was last laid.
    let trails = new WeakMap();
    let shownIcons = 0;
    let shownRockets = 0;
    // How many ring marks are lit, and how far the emblems have turned.
    let litTicks = 0;
    let turned = 0;

    function sync(now, delta, eye) {
        shownIcons = 0;
        litTicks = 0;
        // The emblems turn while there is one to see, by the seconds gone by.
        if (now.icons.length) turned += delta * look.icon.turn;
        icons.forEach((view, i) => {
            const icon = now.icons[i];
            view.group.visible = Boolean(icon);
            if (!icon) return;
            shownIcons += 1;
            view.group.position.set(icon.point[0], icon.point[1], icon.point[2]);
            view.spinner.rotation.y = turned;
            for (const weapon of PICKUPS) view.emblems[weapon].visible = weapon === icon.weapon;
            view.ring.lookAt(eye.x, eye.y, eye.z);
            const lit = ticksLeft(icon.until - now.time, config.pickups.live, view.ticks.length);
            litTicks += lit;
            view.ticks.forEach((tick, k) => { tick.visible = k < lit; });
        });

        shownRockets = 0;
        rockets.forEach((mesh, i) => {
            const rocket = now.rockets[i];
            const drawn = rocket ? rocketShown(rocket, look.rocket) : null;
            mesh.visible = Boolean(drawn);
            if (!drawn) hideFlare(i);
            if (!rocket) return;
            // Its smoke, for the meters it has flown since it was last looked at.
            const before = trails.has(rocket) ? trails.get(rocket) : 0;
            if (rocket.flown > before) {
                for (const back of trailOwed(before, rocket.flown, look.rocket)) {
                    dark.burst([
                        rocket.pos[0] - rocket.dir[0] * back,
                        rocket.pos[1] - rocket.dir[1] * back,
                        rocket.pos[2] - rocket.dir[2] * back
                    ], 'trail');
                }
                trails.set(rocket, rocket.flown);
            }
            if (!drawn) return;
            shownRockets += 1;
            mesh.position.set(drawn.pos[0], drawn.pos[1], drawn.pos[2]);
            mesh.lookAt(drawn.pos[0] + drawn.dir[0], drawn.pos[1] + drawn.dir[1], drawn.pos[2] + drawn.dir[2]);
            // Its glow, just behind its tail, facing the eye: on the tail's
            // own end it lay in one plane with it (`glow.behind`).
            const tail = look.rocket.body[2] / 2 + look.rocket.flame[2] - look.rocket.sink + glowLook.behind;
            const at = [drawn.pos[0] - drawn.dir[0] * tail, drawn.pos[1] - drawn.dir[1] * tail, drawn.pos[2] - drawn.dir[2] * tail];
            const from = [eye.x, eye.y, eye.z];
            const far = Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
            const lit = rocketGlow(far, config);
            const numbers = billboardMatrix(at, from, lit.size);
            if (numbers) {
                flares.setMatrixAt(i, flareMatrix.fromArray(numbers));
                flares.setColorAt(i, flareTint.copy(flareColor).multiplyScalar(lit.strength));
            } else {
                hideFlare(i);
            }
        });
        flares.instanceMatrix.needsUpdate = true;
        if (flares.instanceColor) flares.instanceColor.needsUpdate = true;
    }

    /** A rocket burst: its fire, and the smoke it leaves. One the flash
     *  governor refused (`bright` false) comes up as a swell. */
    function blast(point, bright = true) {
        glow.burst(point, bright ? 'rocketBlast' : 'rocketSwell');
        dark.burst(point, 'rocketSmoke');
    }

    /** A rocket burst on a titan: fire that climbs off the face it struck,
     *  swelling in so it is never a flash, and smoke after it. */
    function struck(point) {
        glow.burst(point, 'rocketFire');
        dark.burst(point, 'rocketPlume');
    }

    function update(delta, eye) {
        dark.update(delta, eye);
        glow.update(delta, eye);
    }

    function clear() {
        for (const view of icons) view.group.visible = false;
        for (const mesh of rockets) mesh.visible = false;
        for (let i = 0; i < rockets.length; i++) hideFlare(i);
        flares.instanceMatrix.needsUpdate = true;
        trails = new WeakMap();
        shownIcons = 0;
        shownRockets = 0;
        litTicks = 0;
        turned = 0;
        dark.clear();
        glow.clear();
    }

    /**
     * Show an icon and a rocket for the one frame the shaders are compiled
     * on, or put everything away again. A hidden thing is compiled the
     * first time it is drawn, which would be a stutter as the first icon
     * appears.
     */
    function warm(on) {
        if (!on) {
            clear();
            return;
        }
        icons[0].group.visible = true;
        icons[0].emblems.rockets.visible = true;
        rockets[0].visible = true;
    }

    /** What is going on, as plain numbers, for the suite and the QA hook. */
    function state() {
        return {
            icons: shownIcons,
            ticks: litTicks,
            turn: turned,
            rockets: shownRockets,
            bursts: glow.active() + dark.active(),
            lit: glow.active()
        };
    }

    return {
        group, icons, rockets, flares, glow, dark,
        sync, blast, struck, update, clear, warm, state
    };
}
