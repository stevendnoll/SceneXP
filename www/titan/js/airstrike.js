// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * airstrike.js - what an air strike looks like (PRD 10.4, TASKS T3).
 *
 * THE RULES DECIDE, AND THIS ONLY SHOWS. radio.js marks the spot and sim.js
 * hurts what is inside the radius, ten seconds of rule time later, once.
 * Nothing here can hurt anything. What is here is the set piece around that
 * one step: a flare and a climbing column of red smoke on the marker from
 * the moment of the call, two aircraft from behind the line that cross over
 * the titans' heads, a line of five blasts walked through the marker, and
 * the wall of dust they leave standing.
 *
 * THE AIRCRAFT CROSS THE VIEW. Flown straight down the line of sight, their
 * five blasts would stand one behind the other and be seen as one. So the
 * path through the marker is turned well off the line from the gun, toward
 * the middle of the plain, and the blasts walk across the frame.
 *
 * THE SEQUENCE IS A PURE FUNCTION OF THE STRIKE AND THE CLOCK, at the top of
 * this file, and tested as plain numbers: where each aircraft is at a time
 * (`aircraftAt`), and what is lit when (`cuesOf`). The view at the bottom
 * only plays those answers into two pools and four boxes an aircraft.
 *
 * THE CLOCK IS THE RULES' OWN, so a pause holds the aircraft in the air and
 * the smoke where it is, with nobody telling them to stop. main.js hands the
 * time in. Once a run is decided the rules stop counting, and main.js lets
 * this clock run on by itself, so a strike on its way when the line falls
 * still arrives and is not left hanging in the sky over the end of the run.
 *
 * THE MIDDLE BLAST IS ON THE MARKER ON THE STEP THE STRIKE LANDS, which is
 * the step the health bars fall. The two before it are the line arriving.
 *
 * NEVER MORE THAN THREE BLASTS IN ANY SECOND, each one swelling in and not
 * switching on, and no flash across the frame. That is the comfort rule (PRD
 * 16.1) kept by the numbers themselves, since the governor that will keep
 * it for every effect is T7's.
 *
 * BIGGER SINCE STEVE'S QA OF 2026-11-25 ("a little bigger and more
 * noticeable"): each blast's fire is larger and burns on as a fireball that
 * climbs (`fire`), a column of smoke stands up out of each after it
 * (`column`), and as each goes off the page is told (`onBlast`), which
 * throws wreckage and a ring of dust out along the ground and jolts the
 * seat by how near it is, unless effects are calmed. Still three blasts in
 * any second: what grew is the size and what follows each, never the count.
 *
 * WHAT STANDS UP IS WHAT IS SEEN. The eye is thirteen meters over a plain
 * hundreds of meters wide, so anything lying on the plain is seen edge on.
 * The ring is as wide as the strike's full effect and is still a line or
 * two of pixels at three hundred meters. The flare and its smoke are what
 * say where the strike will fall.
 */

import { visibility } from './field.min.js';
import { billboardMatrix, glowTexture, createBursts } from './effects.min.js';

// ---- The sequence, as numbers ----------------------------------------------------

/**
 * The way a strike's aircraft fly: the unit direction `{ x, z }` on the
 * plain, with `range`, how far out the marker is. A strike is
 * `{ x, z, lands }`, as radio.js keeps it.
 *
 * The line from the gun to the marker, turned by the config's `crossing`
 * toward the middle of the plain: a marker to the right is crossed from the
 * right, heading left and away, and one to the left (or dead ahead) from
 * the left. So the aircraft spend their pass over the battlefield and not
 * off the edge of what the gun can turn to.
 */
export function pathOf(strike, config) {
    const range = Math.hypot(strike.x, strike.z);
    const bearing = range > 0 ? Math.atan2(strike.x, -strike.z) : 0;
    const side = strike.x > 0 ? -1 : 1;
    const heading = bearing + side * config.airstrike.aircraft.crossing;
    return { x: Math.sin(heading), z: -Math.cos(heading), range, side };
}

/** When a strike was called and when it lands, in seconds of the rules' clock. */
export function timesOf(strike, config) {
    const lands = strike.lands / config.sim.hz;
    return { called: lands - config.radio.air.delay, lands };
}

/**
 * The line of blasts: `{ at, x, z, along }` each, in the order they go off.
 * They are spaced along the aircraft's path with the middle one on the
 * marker, and timed so the middle one is the step the strike lands.
 */
export function blastsOf(strike, config) {
    const look = config.airstrike.blasts;
    const path = pathOf(strike, config);
    const { lands } = timesOf(strike, config);
    const middle = (look.count - 1) / 2;
    const out = [];
    for (let i = 0; i < look.count; i++) {
        const along = (i - middle) * look.spacing;
        out.push({
            at: lands + (i - middle) * look.every,
            x: strike.x + path.x * along,
            z: strike.z + path.z * along,
            along
        });
    }
    return out;
}

/**
 * Everything a strike lights, oldest first: `{ at, kind, point }`, `at` in
 * seconds of the rules' clock and `kind` an entry of the config's
 * `airstrike.glow` or `airstrike.dark`. Smoke off the flare from the call
 * until the landing, then for each blast its fire, its bright heart, the
 * fireball that climbs off it, the dust it throws up, and the column of
 * smoke that stands after it.
 */
export function cuesOf(strike, config) {
    const look = config.airstrike;
    const { called } = timesOf(strike, config);
    const cues = [];
    // Enough that the last one is lit within a puff's gap of the landing.
    const puffs = Math.ceil(config.radio.air.delay / look.smoke.every - 1e-9);
    for (let i = 0; i < puffs; i++) {
        cues.push({ at: called + i * look.smoke.every, kind: 'smoke', point: [strike.x, look.flare.height, strike.z] });
    }
    const B = look.blasts;
    for (const blast of blastsOf(strike, config)) {
        cues.push({ at: blast.at, kind: 'blast', point: [blast.x, B.height, blast.z] });
        cues.push({ at: blast.at, kind: 'core', point: [blast.x, B.height, blast.z] });
        cues.push({ at: blast.at + B.fireAfter, kind: 'fire', point: [blast.x, B.fireHeight, blast.z] });
        cues.push({ at: blast.at + B.dustAfter, kind: 'dust', point: [blast.x, B.dustHeight, blast.z] });
        cues.push({ at: blast.at + B.columnAfter, kind: 'column', point: [blast.x, B.columnHeight, blast.z] });
    }
    // Stable, so two things lit at the same moment stay in the order written.
    return cues.sort((a, b) => a.at - b.at);
}

/**
 * The aircraft in the air at `time`: `{ index, pos, heading, along }` each,
 * and none before they are first drawn or after they are forgotten.
 *
 * They fly a straight line through the marker, at one height and one speed.
 * `along` is how far down that line from the marker an aircraft is
 * (negative before it). The leader is over the marker `early` seconds
 * before the strike lands, and each of the others is `trail` meters behind
 * the one before and `apart` meters to its side. `heading` is the turn
 * about +Y that points a nose built toward +Z down the line.
 */
export function aircraftAt(strike, time, config) {
    const look = config.airstrike.aircraft;
    const path = pathOf(strike, config);
    const { lands } = timesOf(strike, config);
    const heading = Math.atan2(path.x, path.z);
    const out = [];
    for (let i = 0; i < look.count; i++) {
        const along = (time - lands + look.early) * look.speed - i * look.trail;
        if (Math.abs(along) > look.span) continue;
        // To the right of the line of flight, as its pilot sees it.
        const aside = (i - (look.count - 1) / 2) * look.apart;
        out.push({
            index: i,
            pos: [
                strike.x + path.x * along - path.z * aside,
                look.height,
                strike.z + path.z * along + path.x * aside
            ],
            heading,
            along
        });
    }
    return out;
}

/**
 * How much of the flare comes through the fog at `distance` meters: the
 * fog's own curve, and never less than the flare's floor. A flare is a
 * light, and a light is seen through dust that hides a wall. It is also the
 * visitor's own mark, so showing it gives away nothing the fog was hiding.
 */
export function flareVisibility(distance, config) {
    return Math.max(config.airstrike.flare.floor, visibility(distance, config.fog));
}

/** How wide the flare is drawn at `distance`: its size, or a floor of angle. */
export function flareSize(distance, flare) {
    return Math.max(flare.size, flare.minAngle * distance);
}

// ---- The view ---------------------------------------------------------------------

/**
 * The strike, drawn into `scene`.
 *
 *   sync(strike, time, eye)   once a frame: `strike` is the rules' strike on
 *                             its way (or null), `time` the clock in
 *                             seconds, `eye` the camera as `{ x, y, z }`
 *   update(delta, eye)        grow and fade what has been lit
 *   clear()                   a new run: nothing marked, nothing in the air
 *   warm(on)                  everything shown for the frame the shaders are
 *                             compiled on, then put away
 *   state()                   `{ marked, aircraft, cues, runs, bursts }`
 *
 * `onBlast(point)`, if given, is called as each blast goes off, with where
 * (the page throws its wreckage and jolts the seat). It is called once a
 * blast, from `sync`, on the clock `sync` is given, so a pause holds it.
 *
 * A strike is noticed once, by the step it lands on, and everything it will
 * light is worked out then. From there it plays to its end whether or not
 * the rules still hold it, which is how the last two blasts and the dust
 * come after the step the rules forgot it on.
 */
export function createStrikeView(scene, config, { onBlast = null } = {}) {
    const look = config.airstrike;
    const air = config.radio.air;
    const group = new THREE.Group();
    group.name = 'airstrike';

    // The ring on the plain, as wide as the strike's full effect. It takes
    // the fog like the plain it lies on.
    const ring = new THREE.Mesh(
        new THREE.RingGeometry(air.full - look.ring.width, air.full, 48),
        new THREE.MeshBasicMaterial({ color: look.ring.color, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.name = 'strike-marker';
    ring.visible = false;
    group.add(ring);

    // The flare: one soft square that faces the eye. Additive, so it fades
    // to black and looks after its own fog (stage.js, fact 4).
    const flareColor = new THREE.Color(look.flare.color);
    const flareMaterial = new THREE.MeshBasicMaterial({
        color: look.flare.color, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    flareMaterial.userData.selfFog = true;
    const flare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flareMaterial);
    flare.name = 'strike-flare';
    flare.matrixAutoUpdate = false;
    flare.frustumCulled = false;
    flare.renderOrder = 1001;
    flare.visible = false;
    group.add(flare);

    // The aircraft: a few boxes each, one cube and one material between
    // them. Dark, and they take the fog, so they dissolve into it as a titan
    // does.
    const metal = new THREE.MeshLambertMaterial({ color: look.aircraft.color, flatShading: true });
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const aircraft = [];
    for (let i = 0; i < look.aircraft.count; i++) {
        const plane = new THREE.Group();
        plane.name = 'aircraft';
        for (const part of look.aircraft.parts) {
            const mesh = new THREE.Mesh(cube, metal);
            mesh.name = part.name;
            mesh.scale.set(part.size[0], part.size[1], part.size[2]);
            mesh.position.set(part.at[0], part.at[1], part.at[2]);
            plane.add(mesh);
        }
        plane.visible = false;
        group.add(plane);
        aircraft.push(plane);
    }
    scene.add(group);

    // Two pools: what glows is added to the frame, and what does not is
    // taken away from it (effects.js createBursts says why).
    const glow = createBursts(scene, config, { kinds: look.glow, size: look.glow.pool, name: 'strike-glow' });
    const dark = createBursts(scene, config, { kinds: look.dark, size: look.dark.pool, name: 'strike-smoke', dark: true });
    const poolFor = (kind) => (look.dark[kind] ? dark : glow);

    // Each strike seen and not yet played out.
    let runs = [];
    let marked = false;
    let flying = 0;

    function sync(strike, time, eye) {
        if (strike && !runs.some((run) => run.strike.lands === strike.lands)) {
            const kept = { x: strike.x, z: strike.z, lands: strike.lands };
            runs.push({ strike: kept, cues: cuesOf(kept, config), next: 0, lands: timesOf(kept, config).lands });
        }
        let mark = null;
        let planes = [];
        for (const run of runs) {
            while (run.next < run.cues.length && run.cues[run.next].at <= time) {
                const cue = run.cues[run.next];
                run.next += 1;
                poolFor(cue.kind).burst(cue.point, cue.kind);
                if (cue.kind === 'blast' && onBlast) onBlast(cue.point);
            }
            // The marker burns until the strike lands on it.
            if (time < run.lands) mark = run.strike;
            const up = aircraftAt(run.strike, time, config);
            if (up.length) planes = up;
            run.done = run.next >= run.cues.length && time >= run.lands && up.length === 0;
        }
        runs = runs.filter((run) => !run.done);

        marked = Boolean(mark);
        ring.visible = marked;
        flare.visible = marked;
        if (mark) {
            // Just clear of the plain, as the blots under a titan's feet are.
            ring.position.set(mark.x, 0.5, mark.z);
            const at = [mark.x, look.flare.height, mark.z];
            const from = [eye.x, eye.y, eye.z];
            const far = Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
            const numbers = billboardMatrix(at, from, flareSize(far, look.flare));
            if (numbers) {
                flare.matrix.fromArray(numbers);
                flare.matrixWorldNeedsUpdate = true;
            }
            flareMaterial.color.copy(flareColor).multiplyScalar(flareVisibility(far, config));
        }

        flying = planes.length;
        aircraft.forEach((plane, i) => {
            const now = planes.find((one) => one.index === i);
            plane.visible = Boolean(now);
            if (!now) return;
            plane.position.set(now.pos[0], now.pos[1], now.pos[2]);
            plane.rotation.y = now.heading;
        });
    }

    function update(delta, eye) {
        dark.update(delta, eye);
        glow.update(delta, eye);
    }

    function clear() {
        runs = [];
        marked = false;
        flying = 0;
        ring.visible = false;
        flare.visible = false;
        for (const plane of aircraft) plane.visible = false;
        dark.clear();
        glow.clear();
    }

    /**
     * Show everything for the one frame the shaders are compiled on, or put
     * it away again. A hidden thing is compiled the first time it is drawn,
     * which would be a stutter on the first call for air support.
     */
    function warm(on) {
        if (!on) {
            clear();
            return;
        }
        ring.visible = true;
        flare.visible = true;
        for (const plane of aircraft) plane.visible = true;
    }

    /** What is going on, as plain numbers, for the suite and the QA hook. */
    function state() {
        return {
            marked,
            aircraft: flying,
            runs: runs.length,
            cues: runs.reduce((left, run) => left + run.cues.length - run.next, 0),
            bursts: glow.active() + dark.active()
        };
    }

    return { group, ring, flare, aircraft, glow, dark, sync, update, clear, warm, state };
}
