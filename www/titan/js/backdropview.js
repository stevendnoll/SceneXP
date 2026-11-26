// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * backdropview.js - the sky and the far horizon, drawn (backdrop.js says
 * what is where).
 *
 * FIVE THINGS, AND EIGHT DRAWS. The sun and its glare, the cloud deck in
 * two layers, the smoke over the city, the two ridges of hills as one mesh,
 * and the bridge and the port as one more each.
 *
 * WHAT IS SKY IS COLORED BY THE SKY. The clouds, the hills and the sun are
 * plain unlit colors worked out each frame from the look the
 * stage was just given (weather.js lookAt, with the lightning's flash in
 * it), so they go dark with the storm and light with a stroke exactly as
 * the dome behind them does, and none of them needs a shader of its own.
 * They do not take the scene's fog: each is the sky's own color already,
 * which is what fog would have made it, and says so (`selfFog`). THE SMOKE
 * TAKES LIGHT AWAY, as all the smoke in this scene does: soft squares that
 * each remove a share of what is behind them, so a column darkens the sky
 * and the towers behind it and is never a solid thing. With the
 * fog on (`?fog=on`) the whole backdrop is put away, since a fog bank that
 * hides a titan would not show a hill three kilometers off.
 *
 * THE BRIDGE AND THE PORT ARE SOLID, LIT THINGS, built of parts and merged
 * as the airfield's landmarks are, and take the fog like them.
 */

import {
    sunPlace, sunShare, skyTone, cloudSpots, cloudSpeed, cloudAt, lumpAt, plumeSpots, plumeLump, ridgeSolid,
    bridgeParts, portParts
} from './backdrop.min.js';
import { solidOf, lumpOf, partMaterial } from './landmarkview.min.js';
import { glowTexture, billboardMatrix } from './effects.min.js';

/** The backdrop in the scene. */
/** A 0xrrggbb number as [r, g, b], each 0 to 1, as seen on the screen. */
const skyToneOf = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

export function createBackdropView(scene, config, { mobile = false } = {}) {
    const B = config.backdrop;
    const SRGB = THREE.SRGBColorSpace;
    const group = new THREE.Group();
    group.name = 'backdrop';
    const matrix = new THREE.Matrix4();
    const at3 = new THREE.Vector3();
    const turn4 = new THREE.Quaternion();
    const size3 = new THREE.Vector3();
    const euler = new THREE.Euler();
    const tint = new THREE.Color();

    /** An unlit material in a color of the sky's, which fades itself. */
    const skyPaint = (extra = {}) => {
        const material = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, ...extra });
        material.userData.selfFog = true;
        return material;
    };

    // ---- The sun: a disc that faces the seat, and two rings of glare.
    const sun = sunPlace(config);
    const disc = new THREE.CircleGeometry(1, B.sun.sides);
    const sunColor = new THREE.Color(B.sun.color);
    const discs = [[1, B.sun.opacity, 'sun-disc'], ...B.sun.halo.map(([size, share]) => [size, share, 'sun-halo'])].map(([size, share, name], i) => {
        const mesh = new THREE.Mesh(disc, skyPaint({ transparent: true, depthWrite: false }));
        mesh.name = name;
        mesh.position.set(sun.point[0], sun.point[1], sun.point[2]);
        mesh.scale.setScalar(sun.radius * size);
        mesh.lookAt(0, config.seat.eyeHeight, 0);
        // Before every other see-through thing, so a tracer, a glow or a
        // puff of smoke that crosses the sun is drawn over it: the widest
        // ring of glare first, and the disc last.
        mesh.renderOrder = 990 + (B.sun.halo.length - i);
        group.add(mesh);
        return { mesh, share };
    });

    // ---- The cloud deck: every lump of every cloud, a layer a draw.
    const C = B.clouds;
    const clouds = cloudSpots(C, mobile ? C.mobile : C.count);
    const rock = lumpOf(C.lump.seed, C.lump);
    const decks = {};
    for (const name of ['low', 'high']) {
        const mine = clouds.filter((cloud) => cloud.deck === name);
        const count = mine.reduce((sum, cloud) => sum + cloud.lumps.length, 0);
        const mesh = new THREE.InstancedMesh(rock, skyPaint({ vertexColors: true }), Math.max(1, count));
        mesh.name = `clouds-${name}`;
        mesh.frustumCulled = false;
        group.add(mesh);
        decks[name] = { mesh, clouds: mine };
    }
    // The meters the wind has carried the deck.
    let carried = 0;

    function placeClouds() {
        for (const deck of Object.values(decks)) {
            let n = 0;
            for (const cloud of deck.clouds) {
                const now = cloudAt(cloud, carried, C);
                for (const one of cloud.lumps) {
                    const lump = lumpAt(cloud, one, now);
                    at3.set(lump.point[0], lump.point[1], lump.point[2]);
                    turn4.setFromEuler(euler.set(0, lump.turn, 0));
                    size3.set(lump.size[0], lump.size[1], lump.size[2]);
                    deck.mesh.setMatrixAt(n, matrix.compose(at3, turn4, size3));
                    n += 1;
                }
            }
            deck.mesh.instanceMatrix.needsUpdate = true;
        }
    }

    // ---- The smoke over the city: every puff of every column, one draw
    // of soft squares that take light away (as ambientview.js's smoke does).
    const P = B.plumes;
    const plumes = plumeSpots(config, mobile ? P.mobile : P.count);
    const smokeMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true, blending: THREE.SubtractiveBlending,
        // three r186 draws a subtractive material only when it is premultiplied.
        premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    smokeMaterial.userData.selfFog = true;
    const smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), smokeMaterial, Math.max(1, plumes.length * P.lumps));
    smoke.name = 'city-plumes';
    smoke.frustumCulled = false;
    // With the rest of the smoke: after the sun, and before anything that glows.
    smoke.renderOrder = 998;
    const smokeColor = new THREE.Color(P.color);
    for (let i = 0; i < plumes.length * P.lumps; i++) smoke.setColorAt(i, tint.setRGB(0, 0, 0));
    group.add(smoke);
    const eyeAt = [0, config.seat.eyeHeight, 0];

    function placeSmoke(time, wind, thin = 1) {
        let n = 0;
        for (const plume of plumes) {
            for (let i = 0; i < P.lumps; i++) {
                const now = plumeLump(plume, i, time, wind, P);
                smoke.setMatrixAt(n, matrix.fromArray(billboardMatrix(now.point, eyeAt, now.size)));
                smoke.setColorAt(n, tint.copy(smokeColor).multiplyScalar(now.strength * thin));
                n += 1;
            }
        }
        smoke.instanceMatrix.needsUpdate = true;
        if (smoke.instanceColor) smoke.instanceColor.needsUpdate = true;
    }

    // ---- The hills: both ridges, one mesh, a shade to a triangle.
    const H = B.hills;
    const ridges = H.ridges.map((ridge) => ridgeSolid(ridge, H));
    const total = ridges.reduce((sum, ridge) => sum + ridge.positions.length, 0);
    const hillAt = new Float32Array(total);
    const hillShade = new Float32Array(total);
    let offset = 0;
    for (const ridge of ridges) {
        hillAt.set(ridge.positions, offset);
        hillShade.set(ridge.shades, offset);
        offset += ridge.positions.length;
    }
    const hillGeometry = new THREE.BufferGeometry();
    hillGeometry.setAttribute('position', new THREE.BufferAttribute(hillAt, 3));
    hillGeometry.setAttribute('color', new THREE.BufferAttribute(hillShade, 3));
    const hills = new THREE.Mesh(hillGeometry, skyPaint({ vertexColors: true, side: THREE.DoubleSide }));
    hills.name = 'far-hills';
    hills.frustumCulled = false;
    group.add(hills);

    // ---- The bridge and the port: solid, lit, each one mesh.
    const material = partMaterial();
    const bridge = new THREE.Mesh(solidOf(bridgeParts(B.bridge), B.bridge.color), material);
    bridge.name = 'far-bridge';
    bridge.position.set(B.bridge.x, config.sea.level, B.bridge.z);
    bridge.rotation.y = B.bridge.turn;
    const port = new THREE.Mesh(solidOf(portParts(B.port), B.port.color), material);
    port.name = 'far-port';
    port.position.set(B.port.x, 0, B.port.z);
    port.rotation.y = B.port.turn;
    group.add(bridge, port);

    scene.add(group);

    /**
     * One frame. `time` is the clock the setting runs on, `delta` the
     * seconds since the last frame (none while paused), `look` what the
     * stage was just given (weather.js lookAt, flashed or not), and `wind`
     * and `dark` 0 to 1 from the weather.
     */
    const white = skyToneOf(config.weather.clear.clouds);
    function sync({ time, delta = 0, look, wind = 0, dark = 0 }) {
        carried += cloudSpeed(wind, C) * delta;
        placeClouds();
        // White as the day comes, when the line has held (TASKS T9b), and
        // the fires in the city burning down: their smoke thins.
        const day = look.clear || 0;
        placeSmoke(time, wind, 1 - config.weather.clear.plumes * day);
        for (const name of ['low', 'high']) {
            const c = skyTone(look, C[name].mix, C[name].shade).map((v, i) => v + (white[i] - v) * day);
            decks[name].mesh.material.color.setRGB(c[0], c[1], c[2], SRGB);
        }
        const h = skyTone(look, H.mix, 1);
        hills.material.color.setRGB(h[0], h[1], h[2], SRGB);
        // The sun: its own color through the sky's, and less of it as the
        // overcast closes.
        const share = sunShare(dark, B.sun);
        tint.setRGB(look.fog[0], look.fog[1], look.fog[2], SRGB);
        tint.lerp(sunColor, B.sun.mix);
        for (const one of discs) {
            one.mesh.visible = share > 0.01;
            one.mesh.material.color.copy(tint);
            one.mesh.material.opacity = one.share * share;
        }
    }

    /** Put the whole backdrop up, or away (while the fog is on). */
    function show(on) {
        group.visible = Boolean(on);
    }

    placeClouds();
    placeSmoke(0, 0);
    return {
        group, discs, decks, smoke, hills, bridge, port, sync, show,
        state: () => ({ clouds: clouds.length, plumes: plumes.length, carried, shown: group.visible })
    };
}
