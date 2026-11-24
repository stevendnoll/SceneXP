// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * ambientview.js - the background, drawn.
 *
 * AT E2 THIS IS THE MOTION IN BOXES (TASKS E2). Every moving thing is a
 * stand-in, made from the pools and the shapes that already exist, so that
 * how MUCH of it there should be is decided before any of it is made
 * beautiful: the neighboring guns are a box with two barrels, the aircraft
 * are the air strike's own airframe, a rocket is a light, the wreckage is a
 * box with a glow, and the column it raises in the bay is a white box. E3
 * dresses them, in the order Steve ranks them.
 *
 * WHAT IS WHERE IS ambient.js'S. This file reads it and draws, and holds as
 * little as it can.
 *
 * EVERYTHING IS MADE ONCE. The neighbors' tracers are a pool of their own,
 * so the visitor's stream and the background's can never be drawn out of
 * one another's budget. Their tracers are thinner, dimmer and COLD where
 * the visitor's are warm, so the two are never taken for each other.
 *
 * WHAT IS LIGHT LOOKS AFTER ITS OWN FADING and says so (`selfFog`), and
 * what is solid takes the stage's fog. tests/titan-fog holds both.
 */

import {
    createAmbient, stepAmbient, hushed, rocketAt, aircraftOf, wreckageAt, gunTarget, aimTo, turnToward, roundsBy,
    roundTo, gunPoint, emberSpots, emberPositions, blowOf, lightShare
} from './ambient.min.js';
import { createTracers, createBursts, glowTexture, billboardMatrix } from './effects.min.js';
import { fogAt } from './field.min.js';

/** The background in the scene. */
export function createAmbientView(scene, config, { mobile = false } = {}) {
    const A = config.ambient;
    const P = A.pieces;
    const group = new THREE.Group();
    group.name = 'ambient';
    const cube = new THREE.BoxGeometry(1, 1, 1);

    // ---- The neighboring guns: a base, and two barrels that turn and tip.
    const steel = new THREE.MeshLambertMaterial({ color: A.guns.color, flatShading: true });
    const guns = A.guns.spots.map((spot, index) => {
        const at = gunPoint(index, config);
        const mount = new THREE.Group();
        mount.name = 'neighbor-gun';
        mount.position.set(at[0], at[1], at[2]);
        const base = new THREE.Mesh(cube, steel);
        base.scale.set(A.guns.base[0], A.guns.base[1], A.guns.base[2]);
        base.position.y = -A.guns.base[1] / 2;
        base.name = 'neighbor-base';
        mount.add(base);
        const cradle = new THREE.Group();
        cradle.rotation.order = 'YXZ';
        for (const side of [-1, 1]) {
            const barrel = new THREE.Mesh(cube, steel);
            barrel.scale.set(A.guns.barrel[0], A.guns.barrel[1], A.guns.barrel[2]);
            // Pointing down -Z, like the visitor's own gun.
            barrel.position.set(side * A.guns.apart / 2, 0, -A.guns.barrel[2] / 2);
            barrel.name = 'neighbor-barrel';
            cradle.add(barrel);
        }
        mount.add(cradle);
        group.add(mount);
        return { index, at, cradle, yaw: 0, pitch: 0, fired: 0 };
    });

    // ---- Their tracers, and the spark where a round ends.
    const tracers = createTracers(scene, { ...config, tracers: A.tracers });
    tracers.mesh.name = 'ambient-tracers';
    const sparks = createBursts(scene, config, { kinds: A.sparks, size: A.sparks.pool, name: 'ambient-sparks' });

    // ---- Aircraft: two of the strike's own airframe, and the transport.
    const metal = new THREE.MeshLambertMaterial({ color: config.airstrike.aircraft.color, flatShading: true });
    const airframe = (scale, name) => {
        const plane = new THREE.Group();
        plane.name = name;
        plane.rotation.order = 'YXZ';
        for (const part of config.airstrike.aircraft.parts) {
            const mesh = new THREE.Mesh(cube, metal);
            mesh.name = `${name}-${part.name}`;
            mesh.scale.set(part.size[0], part.size[1], part.size[2]);
            mesh.position.set(part.at[0], part.at[1], part.at[2]);
            plane.add(mesh);
        }
        plane.scale.setScalar(scale);
        plane.visible = false;
        group.add(plane);
        return plane;
    };
    const fighters = [airframe(1, 'ambient-aircraft'), airframe(1, 'ambient-aircraft')];
    // An airliner is about three of the strike's aircraft long.
    const transport = airframe(config.world.airliner.length / 22 * P.transport.scale, 'ambient-transport');

    // ---- Wreckage, and the column it raises in the bay.
    const chunk = new THREE.Mesh(cube, new THREE.MeshLambertMaterial({ color: config.city.dark, flatShading: true }));
    chunk.name = 'wreckage';
    chunk.scale.setScalar(P.wreckage.size);
    chunk.visible = false;
    group.add(chunk);
    const splash = new THREE.Mesh(cube, new THREE.MeshLambertMaterial({ color: config.sea.foam, flatShading: true }));
    splash.name = 'splash';
    splash.visible = false;
    group.add(splash);
    scene.add(group);

    // ---- The lights of the set pieces: one pool of soft squares.
    const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    glowMaterial.userData.selfFog = true;
    const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glowMaterial, A.glow.pool);
    glows.name = 'ambient-glows';
    glows.frustumCulled = false;
    glows.renderOrder = 1001;
    const matrix = new THREE.Matrix4();
    const tint = new THREE.Color();
    const colors = {
        rocket: new THREE.Color(A.glow.rocket.color), bloom: new THREE.Color(A.glow.bloom.color),
        wreckage: new THREE.Color(A.glow.wreckage.color)
    };
    for (let i = 0; i < A.glow.pool; i++) {
        matrix.makeScale(0, 0, 0);
        glows.setMatrixAt(i, matrix);
        glows.setColorAt(i, tint.setRGB(0, 0, 0));
    }
    scene.add(glows);

    // ---- Embers past the lens.
    const spots = emberSpots(A.embers, mobile ? A.embers.mobile : A.embers.count);
    const emberAt = new Float32Array(spots.length * 3);
    const emberGeometry = new THREE.BufferGeometry();
    emberGeometry.setAttribute('position', new THREE.BufferAttribute(emberAt, 3));
    const emberMaterial = new THREE.PointsMaterial({
        color: A.embers.color, size: A.embers.size, sizeAttenuation: true, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    });
    emberMaterial.userData.selfFog = true;
    const embers = new THREE.Points(emberGeometry, emberMaterial);
    embers.name = 'ambient-embers';
    embers.frustumCulled = false;
    scene.add(embers);

    let state = createAmbient(A);
    // The set pieces in the air now.
    let pieces = [];
    let lit = 0;
    let rounds = 0;
    // The embers' own clock, with the wind in it (ambient.js emberPositions).
    let carried = 0;
    let quiet = false;
    const eyeAt = [0, config.seat.eyeHeight, 0];

    /** One soft square at a point, as bright as the fog leaves it. */
    function light(point, kind, strength) {
        if (lit >= A.glow.pool) return;
        const far = Math.hypot(point[0] - eyeAt[0], point[1] - eyeAt[1], point[2] - eyeAt[2]);
        const share = lightShare(1 - fogAt(far, point[1], config.fog), A.glow.floor) * strength;
        matrix.fromArray(billboardMatrix(point, eyeAt, A.glow[kind].size));
        glows.setMatrixAt(lit, matrix);
        glows.setColorAt(lit, tint.copy(colors[kind]).multiplyScalar(share));
        lit += 1;
    }

    function place(plane, craft) {
        plane.visible = true;
        plane.position.set(craft.point[0], craft.point[1], craft.point[2]);
        plane.rotation.set(-craft.climb, craft.heading, 0);
    }

    /**
     * One frame. `time` is the clock the background runs on (the run's own
     * while one is on), `delta` the seconds since the last frame (none
     * while paused), `titans` what the rules say of each one out
     * (`{ living, stage, range, chest }`), `strength` 0 to 1, `wind` 0 to
     * 1, and `strikeAt` when an air strike lands, or null.
     */
    function sync({ time, delta, titans, strength, wind = 0, strikeAt = null }) {
        quiet = hushed(titans);
        for (const piece of stepAmbient(state, { time, hush: quiet, strikeAt, strength }, config)) pieces.push(piece);

        // The neighbors: turn to the nearest emerged titan, and fire at it.
        const target = strength > 0 ? gunTarget(titans) : null;
        for (const gun of guns) {
            const want = target ? aimTo(gun.at, target.chest) : { yaw: 0, pitch: 0.12 };
            gun.yaw = turnToward(gun.yaw, want.yaw, A.guns.turn * delta);
            gun.pitch = turnToward(gun.pitch, want.pitch, A.guns.turn * delta);
            gun.cradle.rotation.set(gun.pitch, -gun.yaw, 0);
            const due = roundsBy(gun.index, time, strength, A.guns);
            // Only while it has something to fire at, and is pointing at it.
            if (target && due > gun.fired && Math.abs(gun.yaw - want.yaw) < 0.05) {
                for (let shot = gun.fired; shot < Math.min(due, gun.fired + 3); shot++) {
                    const round = roundTo(gun.at, target.chest, gun.index, shot, A.guns);
                    tracers.fire({ x: gun.at[0], y: gun.at[1], z: gun.at[2] }, { x: round.dir[0], y: round.dir[1], z: round.dir[2] }, round.far);
                    sparks.burst([gun.at[0] + round.dir[0] * round.far, gun.at[1] + round.dir[1] * round.far, gun.at[2] + round.dir[2] * round.far], 'ping');
                    rounds += 1;
                }
            }
            gun.fired = due;
        }

        // The set pieces, each where ambient.js says it is now.
        lit = 0;
        for (const plane of fighters) plane.visible = false;
        transport.visible = false;
        chunk.visible = false;
        splash.visible = false;
        const live = [];
        for (const piece of pieces) {
            let alive = false;
            if (piece.kind === 'salvo') {
                for (const rocket of piece.rockets) {
                    const now = rocketAt(rocket, time, P.salvo);
                    if (time < rocket.at || now) alive = true;
                    if (now) light(now.point, now.flying ? 'rocket' : 'bloom', now.flying ? 1 : now.bloom);
                }
            } else if (piece.kind === 'wreckage') {
                const now = wreckageAt(piece, time, P.wreckage);
                if (now) {
                    alive = true;
                    if (now.flying) {
                        chunk.visible = true;
                        chunk.position.set(now.point[0], now.point[1], now.point[2]);
                        chunk.rotation.set(now.turn, now.turn * 0.7, 0);
                        light(now.point, 'wreckage', 1);
                    } else {
                        splash.visible = now.splash > 0.05;
                        splash.scale.set(P.wreckage.splash.width, Math.max(0.05, now.splash), P.wreckage.splash.width);
                        splash.position.set(now.point[0], now.point[1] + now.splash / 2, now.point[2]);
                    }
                }
            } else {
                const craft = aircraftOf(piece, time, P);
                if (craft.length) {
                    alive = true;
                    if (piece.kind === 'transport') place(transport, craft[0]);
                    else craft.forEach((one, i) => place(fighters[i], one));
                }
            }
            if (alive) live.push(piece);
        }
        pieces = live;
        for (let i = lit; i < A.glow.pool; i++) {
            matrix.makeScale(0, 0, 0);
            glows.setMatrixAt(i, matrix);
        }
        glows.instanceMatrix.needsUpdate = true;
        if (glows.instanceColor) glows.instanceColor.needsUpdate = true;

        // The embers: fewer of them drawn at less strength.
        embers.visible = strength > 0;
        if (embers.visible) {
            carried += delta * blowOf(wind);
            emberPositions(spots, time, carried, A.embers, config.seat.eyeHeight, emberAt);
            emberGeometry.attributes.position.needsUpdate = true;
            emberGeometry.setDrawRange(0, Math.max(1, Math.round(spots.length * strength)));
        }

        tracers.update(delta, { x: eyeAt[0], y: eyeAt[1], z: eyeAt[2] });
        sparks.update(delta, { x: eyeAt[0], y: eyeAt[1], z: eyeAt[2] });
    }

    /** A new run: nothing in the air, and the schedule from its start. */
    function reset() {
        state = createAmbient(A);
        pieces = [];
        rounds = 0;
        carried = 0;
        sparks.clear();
        for (const gun of guns) gun.fired = 0;
    }

    /** Show one of everything for a frame, so its shader is compiled behind
     *  the loading screen and not when the first salvo goes up. */
    function warm(on) {
        for (const plane of [...fighters, transport]) plane.visible = on;
        chunk.visible = on;
        splash.visible = on;
    }

    return {
        group,
        guns,
        tracers,
        sparks,
        glows,
        embers,
        fighters,
        transport,
        chunk,
        splash,
        sync,
        reset,
        warm,
        state: () => ({
            hush: quiet,
            begun: state.begun,
            flying: pieces.map((piece) => piece.kind),
            rounds,
            tracers: tracers.active(),
            lights: lit,
            yaw: guns.map((gun) => gun.yaw)
        })
    };
}
