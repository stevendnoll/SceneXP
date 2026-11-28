// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * ambientview.js - the background, drawn.
 *
 * E3: THE LIVING BATTLEFIELD, DRESSED (TASKS E3). E2 drew every moving thing
 * as a stand-in, to settle how MUCH of it there should be. This is the same
 * background with its own shapes: the neighboring guns in a ring of
 * sandbags behind a shield, their barrels kicking back and flashing, a
 * fighter that is not the air strike's aircraft and a transport that is an
 * airliner, rockets on trails of smoke, wreckage that burns and smokes on
 * its way down and throws up a splash where it lands, two fires on the field
 * with smoke leaning in the wind, searchlights, a radar, a windsock, and
 * gulls that go up from under a titan's foot. All still the site's plain
 * polygons.
 *
 * WHAT IS WHERE IS ambient.js'S. This file reads it and draws, and holds as
 * little as it can.
 *
 * EVERYTHING IS MADE ONCE. The neighbors' tracers are a pool of their own,
 * so the visitor's stream and the background's can never be drawn out of
 * one another's budget. Their tracers are thinner, dimmer and COLD where
 * the visitor's are warm, so the two are never taken for each other.
 *
 * LIGHT IS ADDED AND SMOKE IS TAKEN AWAY. The sky here is pale, and light
 * added to a pale ground hardly shows (T3's lesson), so a trail or a column
 * of smoke is drawn the way the air strike's is: each puff removes a share
 * of what is behind it. What is light looks after its own fading and says
 * so (`selfFog`), smoke does too, and what is solid takes the stage's fog.
 * tests/titan-fog holds all three.
 */

import {
    createAmbient, stepAmbient, hushed, rocketAt, aircraftOf, wreckageAt, gunTarget, aimTo, turnToward, roundsBy, beamOn,
    roundTo, gunPoint, emberSpots, emberPositions, blowOf, lightShare, recoilAt, sandbagSpots, puffsBy, arcLength,
    puffAt, puffsOf, flameAt, beamShare, radarTurn, windsockAt, createGulls, stepGulls, gullAt,
    gunLost, lightLost, beamReach
} from './ambient.min.js';
import { createTracers, createBursts, glowTexture, billboardMatrix } from './effects.min.js';
import { fogAt } from './field.min.js';
import { splashOf, foamRingAt } from './motes.min.js';
import { finGeometry } from './landmarkview.min.js';

/** The background in the scene. `motes` is the pool spray is thrown into
 *  (moteview.js), the page's one. */
export function createAmbientView(scene, config, { mobile = false, motes = null } = {}) {
    const A = config.ambient;
    const P = A.pieces;
    const G = A.guns;
    const group = new THREE.Group();
    group.name = 'ambient';
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const matrix = new THREE.Matrix4();
    const tint = new THREE.Color();
    const at3 = new THREE.Vector3();
    const turn4 = new THREE.Quaternion();
    const size3 = new THREE.Vector3();
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const eyeAt = [0, config.seat.eyeHeight, 0];
    const eye = { x: eyeAt[0], y: eyeAt[1], z: eyeAt[2] };

    /** A box of a size at a place, in a parent. */
    const part = (parent, material, size, at, name) => {
        const mesh = new THREE.Mesh(cube, material);
        mesh.scale.set(size[0], size[1], size[2]);
        mesh.position.set(at[0], at[1], at[2]);
        mesh.name = name;
        parent.add(mesh);
        return mesh;
    };

    // ---- The neighboring guns: a base in a ring of sandbags, and a shield,
    // a breech and two barrels that turn and tip together.
    const steel = new THREE.MeshLambertMaterial({ color: G.color, flatShading: true });
    const guns = G.spots.map((spot, index) => {
        const at = gunPoint(index, config);
        const mount = new THREE.Group();
        mount.name = 'neighbor-gun';
        mount.position.set(at[0], at[1], at[2]);
        part(mount, steel, G.base, [0, -G.base[1] / 2, 0], 'neighbor-base');
        const cradle = new THREE.Group();
        cradle.rotation.order = 'YXZ';
        part(cradle, steel, G.shield, [0, 0.1, -0.9], 'neighbor-shield');
        part(cradle, steel, G.breech, [0, 0, 0.2], 'neighbor-breech');
        const barrels = [-1, 1].map((side) => part(cradle, steel, G.barrel, [side * G.apart / 2, 0, -G.barrel[2] / 2], 'neighbor-barrel'));
        mount.add(cradle);
        group.add(mount);
        return { index, at, cradle, barrels, yaw: 0, pitch: 0, fired: 0, shotAt: -Infinity, smoked: 0 };
    });
    // Every gun's sandbags, one draw.
    const bags = G.spots.flatMap((_, index) => sandbagSpots(index, config));
    const sandbags = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial({ color: G.sand, flatShading: true }), bags.length);
    sandbags.name = 'neighbor-sandbags';
    sandbags.frustumCulled = false;
    bags.forEach((bag, i) => {
        at3.set(bag.x, config.world.ridge.top + G.bag[1] / 2, bag.z);
        turn4.setFromEuler(euler.set(0, bag.turn, 0));
        size3.set(G.bag[0], G.bag[1], G.bag[2]);
        sandbags.setMatrixAt(i, matrix.compose(at3, turn4, size3));
    });
    sandbags.instanceMatrix.needsUpdate = true;
    group.add(sandbags);

    // ---- Their tracers, and the spark where a round ends.
    const tracers = createTracers(scene, { ...config, tracers: A.tracers });
    tracers.mesh.name = 'ambient-tracers';
    const sparks = createBursts(scene, config, { kinds: A.sparks, size: A.sparks.pool, name: 'ambient-sparks' });

    // ---- Aircraft: two fighters of the background's own, and the transport.
    const metal = new THREE.MeshLambertMaterial({ color: A.aircraft.color, flatShading: true });
    const airframe = (parts, scale, name) => {
        const plane = new THREE.Group();
        plane.name = name;
        plane.rotation.order = 'YXZ';
        for (const spec of parts) {
            const mesh = part(plane, metal, spec.size, spec.at, `${name}-${spec.name}`);
            mesh.rotation.y = spec.turn || 0;
            if (!spec.fin) continue;
            // A fin: the swept slab, whose root runs along x, turned so
            // that it runs along the aircraft and rakes back from the nose.
            mesh.geometry = finGeometry(spec.fin.taper, spec.fin.sweep);
            mesh.rotation.y = -Math.PI / 2;
            mesh.scale.set(spec.size[2], spec.size[1], spec.size[0]);
        }
        plane.scale.setScalar(scale);
        plane.visible = false;
        group.add(plane);
        return plane;
    };
    const fighters = [airframe(A.aircraft.fighter, 1, 'ambient-aircraft'), airframe(A.aircraft.fighter, 1, 'ambient-aircraft')];
    const transport = airframe(A.aircraft.transport, P.transport.scale, 'ambient-transport');

    // ---- Wreckage, and what it leaves on the bay.
    const chunk = new THREE.Group();
    chunk.name = 'wreckage';
    const rubble = new THREE.MeshLambertMaterial({ color: config.city.dark, flatShading: true });
    part(chunk, rubble, [P.wreckage.size, P.wreckage.size * 0.6, P.wreckage.size * 0.8], [0, 0, 0], 'wreckage-slab');
    part(chunk, rubble, [P.wreckage.size * 0.5, P.wreckage.size * 0.9, P.wreckage.size * 0.4], [P.wreckage.size * 0.3, P.wreckage.size * 0.2, 0], 'wreckage-spar').rotation.z = 0.6;
    chunk.visible = false;
    group.add(chunk);
    // THE SPLASH IS MOTES (motes.js `splashOf`), thrown into the air once as
    // the wreckage lands. What is kept here is the ring of foam it leaves
    // on the water: a flat band that spreads and thins.
    const W = P.wreckage.splash;
    const splash = new THREE.Group();
    splash.name = 'splash';
    const ringGeometry = new THREE.RingGeometry(1 - W.thick, 1, 28);
    ringGeometry.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(ringGeometry, new THREE.MeshLambertMaterial({
        color: config.sea.foam, transparent: true, depthWrite: false, side: THREE.DoubleSide
    }));
    ring.name = 'splash-ring';
    splash.add(ring);
    splash.visible = false;
    group.add(splash);

    // ---- Searchlights: a housing on the berm, and a beam of added light.
    const L = A.searchlights;
    const beamColor = new THREE.Color(L.color);
    // A BEAM IS A CONE THAT OPENS AWAY FROM ITS LAMP: narrow there, wide at
    // its far end, with its light thinning as it spreads. An open tube, its
    // near end at the lamp and its length down -Z.
    const beamGeometry = new THREE.CylinderGeometry(L.radius[1], L.radius[0], L.length, L.sides, 1, true);
    beamGeometry.rotateX(-Math.PI / 2);
    beamGeometry.translate(0, 0, -L.length / 2);
    const beamAt = beamGeometry.getAttribute('position');
    const beamCount = Number(beamAt && beamAt.count) || 0;
    const beamLight = new Float32Array(beamCount * 3);
    for (let i = 0; i < beamCount; i++) {
        const far = Math.max(0, Math.min(1, -beamAt.getZ(i) / L.length));
        beamLight.fill(1 - (1 - L.fade) * far, i * 3, i * 3 + 3);
    }
    beamGeometry.setAttribute('color', new THREE.BufferAttribute(beamLight, 3));
    const lights = L.spots.map((spot) => {
        const lamp = new THREE.Group();
        lamp.name = 'searchlight';
        lamp.position.set(spot.x, config.world.ridge.top + L.lift, spot.z);
        lamp.rotation.order = 'YXZ';
        part(lamp, steel, [1.6, 1.6, 1.8], [0, 0, 0], 'searchlight-housing');
        const material = new THREE.MeshBasicMaterial({
            color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
            vertexColors: true, side: THREE.DoubleSide
        });
        material.userData.selfFog = true;
        const beam = new THREE.Mesh(beamGeometry, material);
        beam.name = 'searchlight-beam';
        beam.frustumCulled = false;
        lamp.add(beam);
        group.add(lamp);
        return { lamp, beam };
    });

    // ---- The radar, turning on the control tower, and the windsock.
    const tower = config.world.tower;
    const radar = part(group, new THREE.MeshLambertMaterial({ color: A.radar.color, flatShading: true }),
        A.radar.size, [tower.x, tower.height + A.radar.lift, tower.z], 'radar');
    const S = A.windsock;
    const sock = new THREE.Group();
    sock.name = 'windsock';
    sock.position.set(S.x, 0, S.z);
    part(sock, steel, [0.25, S.pole, 0.25], [0, S.pole / 2, 0], 'windsock-pole');
    const pivot = new THREE.Group();
    pivot.position.y = S.pole;
    // The wind blows toward +X, and the sock stands out that way.
    part(pivot, new THREE.MeshLambertMaterial({ color: S.color, flatShading: true }), [S.length, S.girth, S.girth], [S.length / 2, 0, 0], 'windsock-sock');
    sock.add(pivot);
    group.add(sock);

    // ---- Gulls: one flat pair of wings each, every flock in one draw.
    const Q = A.gulls;
    let flocks = createGulls(Q);
    // Which flocks are drawn at rest already, and whether with the
    // background on or off.
    const rested = new Map();
    const birds = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial({ color: Q.color, flatShading: true }), Q.spots.length * Q.each);
    birds.name = 'gulls';
    birds.frustumCulled = false;
    group.add(birds);
    scene.add(group);

    // ---- The lights of the background: one pool of soft squares.
    const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    glowMaterial.userData.selfFog = true;
    const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glowMaterial, A.glow.pool);
    glows.name = 'ambient-glows';
    glows.frustumCulled = false;
    glows.renderOrder = 1001;
    const colors = {};
    for (const [name, spec] of Object.entries(A.glow)) if (spec && typeof spec === 'object') colors[name] = new THREE.Color(spec.color);
    for (let i = 0; i < A.glow.pool; i++) {
        glows.setMatrixAt(i, matrix.makeScale(0, 0, 0));
        glows.setColorAt(i, tint.setRGB(0, 0, 0));
    }
    scene.add(glows);

    // ---- Smoke: one pool of soft squares that take light away.
    const K = A.smoke;
    const smokeMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true, blending: THREE.SubtractiveBlending,
        // three r186 draws a subtractive material only when it is premultiplied.
        premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    smokeMaterial.userData.selfFog = true;
    const smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), smokeMaterial, K.pool);
    smoke.name = 'ambient-smoke';
    smoke.frustumCulled = false;
    // Smoke first, and fire over it.
    smoke.renderOrder = 999;
    const smokeColors = { trail: new THREE.Color(K.trail.color), column: new THREE.Color(K.column.color) };
    // `shown` is whether a puff's square is in the mesh, so one that is
    // gone is shrunk away once and not again every frame.
    const puffs = Array.from({ length: K.pool }, () => ({ live: false, shown: false, kind: 'trail', born: 0, from: [0, 0, 0] }));
    let nextPuff = 0;
    for (let i = 0; i < K.pool; i++) {
        smoke.setMatrixAt(i, matrix.makeScale(0, 0, 0));
        smoke.setColorAt(i, tint.setRGB(0, 0, 0));
    }
    scene.add(smoke);
    const puff = (from, kind, time) => {
        const p = puffs[nextPuff];
        nextPuff = (nextPuff + 1) % K.pool;
        p.live = true;
        p.kind = kind;
        p.born = time;
        p.from = [from[0], from[1], from[2]];
    };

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

    // ---- And ash, falling through the same air: solid and lit, so it
    // shows against the sky and darkens with the storm.
    const ashSpots = emberSpots(A.ash, mobile ? A.ash.mobile : A.ash.count);
    const ashAt = new Float32Array(ashSpots.length * 3);
    const ashGeometry = new THREE.BufferGeometry();
    ashGeometry.setAttribute('position', new THREE.BufferAttribute(ashAt, 3));
    const ash = new THREE.Points(ashGeometry, new THREE.PointsMaterial({
        color: A.ash.color, size: A.ash.size, sizeAttenuation: true, transparent: true, opacity: A.ash.opacity, depthWrite: false
    }));
    ash.name = 'ambient-ash';
    ash.frustumCulled = false;
    scene.add(ash);

    let state = createAmbient(A);
    // The set pieces in the air now.
    let pieces = [];
    // WHAT WAS BEGUN, FOR THE SOUND (T8 round 2): each set piece as it
    // begins and each neighbor's round as it is fired, until main.js takes
    // them (`takeHeard`) on the frame they happen.
    let heard = [];
    let lit = 0;
    let wasLit = 0;
    let rounds = 0;
    let quiet = false;
    let smoking = 0;
    // How many neighboring guns are knocked out, as last drawn.
    let out = 0;
    // How many pieces of wreckage have gone into the bay, which is also
    // what makes each splash its own.
    let splashes = 0;
    // How many puffs each fire has sent up.
    let sent = A.fires.spots.map(() => 0);
    // The embers' own clock, with the wind in it (ambient.js emberPositions).
    let carried = 0;

    /** One soft square at a point, as bright as the fog leaves it. */
    function light(point, kind, strength, scale = 1) {
        if (lit >= A.glow.pool) return;
        const far = Math.hypot(point[0] - eyeAt[0], point[1] - eyeAt[1], point[2] - eyeAt[2]);
        const share = lightShare(1 - fogAt(far, point[1], config.fog), A.glow.floor) * strength;
        matrix.fromArray(billboardMatrix(point, eyeAt, A.glow[kind].size * scale));
        glows.setMatrixAt(lit, matrix);
        glows.setColorAt(lit, tint.copy(colors[kind]).multiplyScalar(share));
        lit += 1;
    }

    function place(plane, craft) {
        plane.visible = true;
        plane.position.set(craft.point[0], craft.point[1], craft.point[2]);
        plane.rotation.set(-craft.climb, craft.heading, 0);
    }

    /** A point behind an aircraft, `back` meters along its own tail. */
    const behind = (craft, back) => {
        const flat = Math.cos(craft.climb);
        return [
            craft.point[0] - Math.sin(craft.heading) * flat * back,
            craft.point[1] - Math.sin(craft.climb) * back,
            craft.point[2] - Math.cos(craft.heading) * flat * back
        ];
    };

    /**
     * One frame. `time` is the clock the background runs on (the run's own
     * while one is on), `delta` the seconds since the last frame (none
     * while paused), `titans` what the rules say of each one out
     * (`{ living, stage, range, chest }`), `steps` this frame's footfalls
     * (`{ x, z }`), `strength` 0 to 1, `wind` and `dark` 0 to 1 from the
     * weather, `calm` whether calmer effects are on, `strikeAt` when an
     * air strike lands, or null, `losses` how many losses the line has
     * taken (ambient.js lossesOf), and `away` how many transports the run
     * has earned.
     */
    // Whether the transport was drawn this frame.
    let flown = false;
    // How far the searchlights have swung from their sweep on to a titan
    // the line lights, the point they light, and the titan the guns are on.
    let lean = 0;
    let watched = null;
    let aimedAt = null;
    // Each lamp's beam as last drawn: `{ yaw, pitch, length, far }`.
    let beams = [];
    function sync({ time, delta, titans, steps = [], strength, wind = 0, dark = 0, calm = false, strikeAt = null, losses = 0, away = 0 }) {
        const on = strength > 0;
        quiet = hushed(titans);
        for (const piece of stepAmbient(state, { time, hush: quiet, strikeAt, strength, away }, config)) {
            pieces.push(piece);
            heard.push({ kind: 'piece', piece });
        }
        lit = 0;

        // The neighbors: turn to the nearest emerged titan, and fire at it.
        const target = on ? gunTarget(titans) : null;
        aimedAt = target && target.id !== undefined ? target.id : null;
        out = 0;
        for (const gun of guns) {
            if (gunLost(gun.index, losses, A.losses)) {
                // KNOCKED OUT: its barrels fall, it fires nothing, and it
                // burns, with smoke going up from it.
                gun.pitch = turnToward(gun.pitch, -A.losses.droop, G.turn * delta);
                gun.cradle.rotation.set(gun.pitch, -gun.yaw, 0);
                for (const barrel of gun.barrels) barrel.position.z = -G.barrel[2] / 2;
                gun.fired = roundsBy(gun.index, time, strength, G);
                light([gun.at[0], gun.at[1] + 0.6, gun.at[2]], 'flame', flameAt(gun.index + 11, time), 0.5);
                const due = puffsOf(time, A.losses.smoke);
                if (due > gun.smoked) puff([gun.at[0], gun.at[1] + 1, gun.at[2]], 'column', time);
                gun.smoked = due;
                out += 1;
                continue;
            }
            gun.smoked = puffsOf(time, A.losses.smoke);
            const want = target ? aimTo(gun.at, target.chest) : { yaw: 0, pitch: 0.12 };
            gun.yaw = turnToward(gun.yaw, want.yaw, G.turn * delta);
            gun.pitch = turnToward(gun.pitch, want.pitch, G.turn * delta);
            gun.cradle.rotation.set(gun.pitch, -gun.yaw, 0);
            const due = roundsBy(gun.index, time, strength, G);
            // Only while it has something to fire at, and is pointing at it.
            if (target && due > gun.fired && Math.abs(gun.yaw - want.yaw) < 0.05) {
                for (let shot = gun.fired; shot < Math.min(due, gun.fired + 3); shot++) {
                    const round = roundTo(gun.at, target.chest, gun.index, shot, G);
                    tracers.fire({ x: gun.at[0], y: gun.at[1], z: gun.at[2] }, { x: round.dir[0], y: round.dir[1], z: round.dir[2] }, round.far);
                    sparks.burst([gun.at[0] + round.dir[0] * round.far, gun.at[1] + round.dir[1] * round.far, gun.at[2] + round.dir[2] * round.far], 'ping');
                    rounds += 1;
                    gun.shotAt = time;
                    heard.push({ kind: 'round', point: gun.at });
                }
            }
            gun.fired = due;
            // The barrels kick back, and a small flash stands at the muzzle
            // for a moment (never under calmer effects).
            const since = time - gun.shotAt;
            const back = recoilAt(since, G);
            for (const barrel of gun.barrels) barrel.position.z = -G.barrel[2] / 2 + back;
            if (!calm && since >= 0 && since < G.flash) {
                const flat = Math.cos(gun.pitch);
                const reach = G.barrel[2] + 0.4;
                light([gun.at[0] + Math.sin(gun.yaw) * flat * reach, gun.at[1] + Math.sin(gun.pitch) * reach, gun.at[2] - Math.cos(gun.yaw) * flat * reach], 'muzzle', 1);
            }
        }

        // The set pieces, each where ambient.js says it is now.
        for (const plane of fighters) plane.visible = false;
        transport.visible = false;
        flown = false;
        chunk.visible = false;
        splash.visible = false;
        const live = [];
        for (const piece of pieces) {
            let alive = false;
            if (piece.kind === 'salvo') {
                for (const rocket of piece.rockets) {
                    const now = rocketAt(rocket, time, P.salvo);
                    if (time < rocket.at || now) alive = true;
                    if (!now) continue;
                    light(now.point, now.flying ? 'rocket' : 'bloom', now.flying ? 1 : now.bloom);
                    if (now.flying) {
                        // A puff of trail for every so many meters flown.
                        const owed = puffsBy(arcLength(rocket.from, rocket.to, P.salvo.peak, (time - rocket.at) / P.salvo.seconds), A.trail.rocket);
                        if (owed > (rocket.laid || 0)) puff(now.point, 'trail', time);
                        rocket.laid = owed;
                    }
                }
            } else if (piece.kind === 'wreckage') {
                const now = wreckageAt(piece, time, P.wreckage);
                if (now) {
                    alive = true;
                    if (now.flying) {
                        chunk.visible = true;
                        chunk.position.set(now.point[0], now.point[1], now.point[2]);
                        chunk.rotation.set(now.turn, now.turn * 0.7, 0);
                        light(now.point, 'wreckage', flameAt(3, time));
                        const owed = puffsBy(arcLength(piece.from, piece.to, P.wreckage.peak, (time - piece.at) / P.wreckage.seconds), A.trail.wreckage);
                        if (owed > (piece.laid || 0)) puff(now.point, 'trail', time);
                        piece.laid = owed;
                    } else {
                        // Into the bay: the splash is thrown up once, at
                        // the moment it lands, and the foam spreads.
                        if (!piece.splashed) {
                            piece.splashed = true;
                            splashes += 1;
                            if (motes) motes.emit(splashOf(now.point, A.seed + splashes * 7919, config.motes.splash, motes.share * (calm ? A.calm : 1)), piece.at + P.wreckage.seconds);
                        }
                        const foam = foamRingAt(now.landed, W);
                        if (foam) {
                            splash.visible = true;
                            // Just clear of the waves' tops, so it is not cut by them.
                            splash.position.set(now.point[0], now.point[1] + 1.2, now.point[2]);
                            ring.scale.set(foam.radius, 1, foam.radius);
                            ring.material.opacity = foam.share;
                        }
                    }
                }
            } else {
                const craft = aircraftOf(piece, time, P);
                if (craft.length) {
                    alive = true;
                    if (piece.kind === 'transport') {
                        place(transport, craft[0]);
                        flown = true;
                    } else {
                        craft.forEach((one, i) => {
                            place(fighters[i], one);
                            // Its engines, burning behind it.
                            light(behind(one, 9), 'burner', 1);
                        });
                    }
                }
            }
            if (alive) live.push(piece);
        }
        pieces = live;

        // The fires on the field: a flame that flickers, and its smoke.
        A.fires.spots.forEach((fire, i) => {
            if (!on) return;
            light(fire.at, 'flame', flameAt(i, time));
            light([fire.at[0] + 5, fire.at[1] + 4, fire.at[2]], 'flame', flameAt(i + 7, time) * 0.7, 0.6);
            const due = puffsOf(time, A.fires.every);
            if (due > sent[i]) puff(fire.at, 'column', time);
            sent[i] = due;
        });

        // Only the squares that were lit last frame and are not now.
        for (let i = lit; i < wasLit; i++) glows.setMatrixAt(i, matrix.makeScale(0, 0, 0));
        wasLit = lit;
        glows.instanceMatrix.needsUpdate = true;
        if (glows.instanceColor) glows.instanceColor.needsUpdate = true;

        // The smoke, each puff where the wind has taken it by now.
        smoking = 0;
        for (let i = 0; i < K.pool; i++) {
            const p = puffs[i];
            const now = p.live ? puffAt(p.from, time - p.born, wind, K[p.kind]) : null;
            if (!now) {
                p.live = false;
                if (p.shown) smoke.setMatrixAt(i, matrix.makeScale(0, 0, 0));
                p.shown = false;
                continue;
            }
            p.shown = true;
            smoking += 1;
            const far = Math.hypot(now.point[0] - eyeAt[0], now.point[1] - eyeAt[1], now.point[2] - eyeAt[2]);
            smoke.setMatrixAt(i, matrix.fromArray(billboardMatrix(now.point, eyeAt, now.size)));
            smoke.setColorAt(i, tint.copy(smokeColors[p.kind]).multiplyScalar(now.strength * (1 - fogAt(far, now.point[1], config.fog))));
        }
        smoke.instanceMatrix.needsUpdate = true;
        if (smoke.instanceColor) smoke.instanceColor.needsUpdate = true;

        // The searchlights, the radar and the windsock. A titan the line is
        // told to light (`lit`: the Apex breaking ground, for the first
        // `entrance.lights` seconds, TASKS T9d) has every lamp swung on to
        // its `light` point over `turn` seconds, its beam drawn out to end
        // there and tightened (ambient.js beamReach), and back to sweeping
        // after.
        const watch = titans.find((titan) => titan.lit && titan.living) || null;
        lean = Math.max(0, Math.min(1, lean + (watch ? 1 : -1) * delta / L.turn));
        if (watch) watched = watch.light || watch.chest;
        const u = Math.min(1, lean);
        const glare = 1 + (L.glare - 1) * u * u * (3 - 2 * u);
        beams = lights.map((one, i) => {
            const aim = beamOn(i, time, L, watched, lean, config.world.ridge.top);
            const reach = beamReach(i, watched, lean, L, config.world.ridge.top);
            one.lamp.rotation.set(aim.pitch, -aim.yaw, 0);
            const across = reach.far / L.radius[1];
            one.beam.scale.set(across, across, reach.length / L.length);
            const share = on && !lightLost(i, losses, A.losses) ? beamShare(dark, L) : 0;
            one.beam.visible = share > 0;
            one.beam.material.color.copy(beamColor).multiplyScalar(share * glare);
            return { yaw: aim.yaw, pitch: aim.pitch, length: reach.length, far: reach.far };
        });
        radar.rotation.y = radarTurn(time, A.radar);
        const hang = windsockAt(time, wind, S);
        pivot.rotation.set(0, hang.sway, -hang.droop);

        // The gulls: any flock a foot has come down by goes up.
        if (on) stepGulls(flocks, steps, time, Q);
        let n = 0;
        for (const flock of flocks.flocks) {
            // A flock at rest is written once, not every frame.
            const resting = flock.upAt === null;
            if (resting && rested.get(flock) === on) {
                n += flock.birds.length;
                continue;
            }
            rested.set(flock, resting ? on : null);
            for (const bird of flock.birds) {
                const now = gullAt(flock, bird, time, Q);
                at3.set(now.point[0], now.point[1], now.point[2]);
                turn4.setFromEuler(euler.set(0, now.heading, 0));
                // Wings out on the beat and half folded between, and folded
                // away at rest. None at all at no strength.
                const span = on ? Q.size * (now.wings === 0 && flock.upAt === null ? 0.3 : 0.45 + 0.55 * Math.abs(now.wings)) : 0;
                size3.set(span, on ? 0.12 : 0, on ? Q.size * 0.32 : 0);
                birds.setMatrixAt(n, matrix.compose(at3, turn4, size3));
                n += 1;
            }
        }
        birds.instanceMatrix.needsUpdate = true;

        // The embers: fewer of them drawn at less strength.
        embers.visible = on;
        if (on) {
            carried += delta * blowOf(wind);
            emberPositions(spots, time, carried, A.embers, config.seat.eyeHeight, emberAt);
            emberGeometry.attributes.position.needsUpdate = true;
            emberGeometry.setDrawRange(0, Math.max(1, Math.round(spots.length * strength)));
        }
        // And the ash, on the same wind, which carries it further.
        ash.visible = on;
        if (on) {
            emberPositions(ashSpots, time, carried, A.ash, config.seat.eyeHeight, ashAt);
            ashGeometry.attributes.position.needsUpdate = true;
            ashGeometry.setDrawRange(0, Math.max(1, Math.round(ashSpots.length * strength)));
        }

        tracers.update(delta, eye);
        sparks.update(delta, eye);
    }

    /** A new run: nothing in the air, and the schedule from its start. */
    function reset() {
        state = createAmbient(A);
        flocks = createGulls(Q);
        pieces = [];
        heard = [];
        rounds = 0;
        splashes = 0;
        carried = 0;
        sent = A.fires.spots.map(() => 0);
        for (let i = 0; i < K.pool; i++) {
            puffs[i].live = false;
            if (puffs[i].shown) smoke.setMatrixAt(i, matrix.makeScale(0, 0, 0));
            puffs[i].shown = false;
        }
        smoke.instanceMatrix.needsUpdate = true;
        sparks.clear();
        for (const gun of guns) {
            gun.fired = 0;
            gun.shotAt = -Infinity;
            gun.smoked = 0;
            gun.pitch = 0;
        }
        out = 0;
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
        sandbags,
        tracers,
        sparks,
        glows,
        smoke,
        embers,
        ash,
        fighters,
        transport,
        chunk,
        splash,
        lights,
        radar,
        sock,
        pivot,
        birds,
        sync,
        reset,
        warm,
        /** What was begun since this was last asked, for the sound. */
        takeHeard() {
            const out = heard;
            heard = [];
            return out;
        },
        state: () => ({
            hush: quiet,
            // How far the lamps have swung on to a titan the line lights,
            // each beam as drawn (`{ yaw, pitch, length, far }`), the point
            // they light, and the titan the guns are on.
            lean,
            beams: beams.map((beam) => ({ ...beam })),
            lit: watched ? watched.slice() : null,
            aimedAt,
            // Whether the transport is drawn this frame.
            transport: flown,
            begun: state.begun,
            sent: state.sent,
            flying: pieces.map((piece) => piece.kind),
            rounds,
            tracers: tracers.active(),
            lights: lit,
            smoke: smoking,
            out,
            splashes,
            gulls: flocks.flocks.filter((flock) => flock.upAt !== null).length,
            yaw: guns.map((gun) => gun.yaw)
        })
    };
}
