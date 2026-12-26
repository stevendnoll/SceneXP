// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stage.js - the renderer, the lens, the lights and the night.
 *
 * THE LIGHTS HERE ARE THE RULE'S LIGHTS (PLANNING 4). light.js works out
 * how much light reaches a point with three.js's own arithmetic, and this
 * file builds the real lights from the same config numbers and the same
 * solved intensities, so a figure that looks lit is a figure that is held.
 * tests/nightmare-stage reads these lights back and holds them to the rule.
 *
 * THREE LIGHTS, ALWAYS:
 *
 *   THE FLASHLIGHT  A spotlight carried by the camera, in the hand and not
 *                   at the eye (a light at the eye hides every shadow it
 *                   casts behind the thing that casts it). Its target is
 *                   one meter ahead of the hand, so the beam runs beside
 *                   the line of sight, not across it. It is the one light
 *                   that casts shadows.
 *   THE FIRE        A point light a little above the stones. Its intensity
 *                   follows the fuel through light.js `fireIntensity`,
 *                   times a small fast shimmer that is picture only.
 *   THE NIGHT       A hemisphere fill so low an unlit figure is barely
 *                   there. The visitor's brightness setting scales it and
 *                   the sky, and nothing else.
 *
 * and two that are dark until asked for: a flare high over the clearing
 * (`setFlare`, as much of it as is burning), and a flash of lightning
 * (`setFlash`, which comes from the side the stroke fell on). Both are in
 * the scene from the start, so the first of either does not stop the page
 * to build every shader again.
 *
 * AND A BURNING STICK OR TWO (`setBrands`, 2026-12-13): as many point
 * lights as may burn at once, dark until one lands, each given the place
 * and the intensity the rule itself works with (light.js `lightFrom`).
 *
 * THE FLASHLIGHT CAN SHAKE (`setSway`): its target is moved off the line
 * of sight by exactly the lean the rule measures with (light.js
 * `swayLocal`), so a trembling beam still lights what it holds.
 *
 * MORNING (`setMorning`) is the last light turned all the way up: the
 * same fill, gone gray, a pale sky, and nothing fading to black.
 *
 * THE STARS ARE OUT UNTIL THE CLOUD CLOSES (`setCloud`, TASKS N5). Points on
 * the dome, behind every branch, in one draw. They come out as the last
 * light goes, and in the second act the cloud comes over them from the
 * side the wind blows from (weather.js `starSpots`). They do not twinkle:
 * nothing in this picture flickers that does not have to.
 *
 * AND OVER THE TREES, THE HORIZON (horizonview.js, 2026-12-22): a moon, and
 * the clouds going over it. It is told what the sky is told, in the one place
 * the sky is made (`applyNight`), and lights nothing.
 *
 * THE NIGHT FADES TO BLACK WITH DISTANCE. That is three.js's fog, set to
 * pure black, and it reads as night, not as weather. Two facts about it,
 * both found by Ember Titans and both true here:
 *
 *   IT IS MEASURED ALONG THE CAMERA'S AXIS (`vFogDepth = - mvPosition.z`),
 *   so a trunk at the edge of the frame is less faded than the same trunk
 *   dead ahead, and would darken and lighten as the view swings. This view
 *   turns all the way round. `patchFade` swaps that line for the true
 *   distance from the eye, once, before any material compiles.
 *
 *   IT IS APPLIED AFTER THE OUTPUT ENCODE, so its color is a screen color.
 *   Black is black either way, and a glowing thing faded toward black is
 *   simply dimmer, so nothing here needs to fade itself.
 *
 * NO TONE MAPPING (PLANNING 4.6). A dark scene lives in the toe of a filmic
 * curve, where what a number draws cannot be predicted. Without one, a
 * surface draws at exactly sRGB( albedo * light / PI ), and every lit
 * material sets three's `dithering` flag so the dark gradients do not band.
 */

import { createResolution } from '../../shared/js/resolution-1.0.0.min.js';
import { fireIntensity, flareIntensity, swayLocal, focusOf } from './light.min.js';
import { starSpots, starShare } from './weather.min.js';
import { createHorizon, SKY_ORDER } from './horizonview.min.js';
import { fogColor, patchFog } from './fog.min.js';
import { cabinOf } from './cabin.min.js';

const DEG = Math.PI / 180;

/**
 * The vertical field of view, in degrees, for a frame of this shape. Wide
 * screens get `wideFov`. A tall one opens up, to at most `tallFov`, so the
 * view is still `minAcross` degrees from side to side.
 */
export function fovFor(aspect, lens) {
    const safe = aspect > 0 ? aspect : 1;
    const need = 2 * Math.atan(Math.tan(lens.minAcross * DEG / 2) / safe) / DEG;
    return Math.min(lens.tallFov, Math.max(lens.wideFov, need));
}

/**
 * The vertical field of view at a zoom (the Titans' `zoomedFov`): the
 * picture is `zoom` times as large, which is its tangent that many times
 * as small. Anything that is not a zoom is the whole view.
 */
export function zoomedFov(fov, zoom) {
    const k = zoom > 0 ? zoom : 1;
    return 2 * Math.atan(Math.tan(fov * DEG / 2) / k) / DEG;
}

/** The horizontal field of view, in degrees, that goes with a vertical one. */
export function acrossFor(aspect, fov) {
    return 2 * Math.atan(Math.tan(fov * DEG / 2) * aspect) / DEG;
}

/**
 * Where a point in the world is on the screen, for a view from `eye`:
 * `{ x, y }` as shares of the frame from its left and its top, or null for
 * a point behind the view. `fov` is the vertical field of view in degrees.
 * Plain arithmetic, the same turn `aimCamera` gives the camera, so the HUD
 * can put a mark on a thing without asking the renderer where it drew it.
 */
export function screenSpot(point, eye, view, fov, aspect) {
    const dx = point.x - eye.x;
    const dy = point.y - eye.y;
    const dz = point.z - eye.z;
    const cy = Math.cos(view.yaw);
    const sy = Math.sin(view.yaw);
    // Undo the yaw, then the pitch.
    const x = dx * cy + dz * sy;
    const flat = -dx * sy + dz * cy;
    const cp = Math.cos(view.pitch);
    const sp = Math.sin(view.pitch);
    const y = dy * cp + flat * sp;
    const z = -dy * sp + flat * cp;
    if (z >= -1e-6) return null;
    const half = Math.tan(fov * DEG / 2);
    return { x: 0.5 + (x / -z) / (half * aspect) / 2, y: 0.5 - (y / -z) / half / 2 };
}

export const FADE_AXIS = 'vFogDepth = - mvPosition.z;';
export const FADE_DISTANCE = 'vFogDepth = length( mvPosition.xyz );';

/**
 * Measure three's fog from the eye rather than along the camera's axis.
 * Edits three's own shader chunk, once, before any material compiles.
 * Returns false, having changed nothing, if the line it replaces is not
 * there, which is what a three.js upgrade that reworded it would look like,
 * and a test holds that it is.
 */
export function patchFade(three) {
    const chunks = three && three.ShaderChunk;
    if (!chunks || typeof chunks.fog_vertex !== 'string') return false;
    if (chunks.fog_vertex.includes(FADE_DISTANCE)) return true;
    if (!chunks.fog_vertex.includes(FADE_AXIS)) return false;
    chunks.fog_vertex = chunks.fog_vertex.replace(FADE_AXIS, FADE_DISTANCE);
    return true;
}

/** Point the camera: `yaw` to the right and `pitch` up, both radians. */
export function aimCamera(camera, yaw, pitch) {
    camera.rotation.set(pitch, -yaw, 0);
}

/** How far up the sky a direction is, 0 at and under the horizon band and
 *  1 at the zenith: where the dome's color is on its way from one to the
 *  other. `y` is the direction's height, -1 to 1. */
export function skyRise(y) {
    const t = Math.max(0, Math.min(1, (y - 0.08) / 0.72));
    return t * t * (3 - 2 * t);
}

/** The sky: a dome behind everything, darker at the horizon, where the
 *  trunks are, than overhead, where the bare branches cross it. */
function buildSky(config) {
    const S = config.night.sky;
    const geometry = new THREE.SphereGeometry(S.radius, 24, 14);
    const position = geometry.attributes.position;
    const colors = new Float32Array(position.count * 3);
    const low = new THREE.Color(S.horizon);
    const high = new THREE.Color(S.zenith);
    const mixed = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
        mixed.copy(low).lerp(high, skyRise(position.getY(i) / S.radius));
        colors[i * 3] = mixed.r;
        colors[i * 3 + 1] = mixed.g;
        colors[i * 3 + 2] = mixed.b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    // The day's sky, for the morning: each corner's night color and its
    // day color, kept so the dome can be drawn anywhere between them.
    const M = config.night.morning.sky;
    const paleLow = new THREE.Color(M.horizon);
    const paleHigh = new THREE.Color(M.zenith);
    const night = Float32Array.from(colors);
    const day = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
        mixed.copy(paleLow).lerp(paleHigh, skyRise(position.getY(i) / S.radius));
        day[i * 3] = mixed.r;
        day[i * 3 + 1] = mixed.g;
        day[i * 3 + 2] = mixed.b;
    }
    const material = new THREE.MeshBasicMaterial({
        vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false
    });
    // Pinned to the far plane: drawn last, it loses the depth test to
    // anything already drawn at any distance and wins only where nothing was.
    material.onBeforeCompile = (shader) => {
        if (typeof shader.vertexShader !== 'string') return;
        shader.vertexShader = shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n\tgl_Position.z = gl_Position.w;'
        );
    };
    const dome = new THREE.Mesh(geometry, material);
    dome.name = 'sky';
    dome.renderOrder = 1000;
    dome.frustumCulled = false;
    dome.userData.night = night;
    dome.userData.day = day;
    return dome;
}

/** The stars, as one set of points round the eye: each its own brightness,
 *  in its own color, written by `setCloud` and the night. */
function buildStars(config) {
    const T = config.weather.stars;
    const spots = starSpots(T, config.weather.wind.toward);
    const position = new Float32Array(spots.length * 3);
    spots.forEach((star, i) => {
        position[i * 3] = star.x * T.radius;
        position[i * 3 + 1] = star.y * T.radius;
        position[i * 3 + 2] = star.z * T.radius;
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    const colors = new Float32Array(spots.length * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
        size: T.size, sizeAttenuation: false, vertexColors: true, transparent: true,
        depthWrite: false, fog: false, blending: THREE.AdditiveBlending
    }));
    points.name = 'stars';
    points.frustumCulled = false;
    // Before the moon and the clouds, which go over them.
    points.renderOrder = SKY_ORDER.stars;
    return { points, spots, colors, geometry };
}

/**
 * The scene, the camera, the lights and the night, with no renderer, so a
 * test can build all of it on real three.js and read it back.
 *
 * `shadows` is whether the beam casts them. Where it does not, the rule
 * gives up the cover of a trunk with it (config `torch.cover`, which the
 * caller sets the same way: main.js `coverFor`).
 */
export function buildScene(config, { aspect = 16 / 9, mobile = false, shadows = true } = {}) {
    // IN THE WALK'S FOG (fog.js) there is no sky, and what is far off is the
    // color of the fog.
    const G = config.night.fog || null;
    if (G) patchFog(THREE, config.camp.cabin ? cabinOf(config.camp.cabin) : null, G);
    else patchFade(THREE);
    const scene = new THREE.Scene();
    const lens = config.lens;
    const N = config.night;

    const camera = new THREE.PerspectiveCamera(fovFor(aspect, lens), aspect, lens.near, lens.far);
    camera.position.set(0, config.seat.eyeHeight, 0);
    camera.rotation.order = 'YXZ';
    // In the scene, so what is parented to it (the flashlight) is drawn.
    scene.add(camera);

    scene.background = new THREE.Color(N.fade.color);
    const fade = new THREE.Fog(N.fade.color, N.fade.near, N.fade.far);
    scene.fog = fade;

    const sky = buildSky(config);
    sky.position.set(0, config.seat.eyeHeight, 0);
    scene.add(sky);
    const stars = buildStars(config);
    stars.points.position.set(0, config.seat.eyeHeight, 0);
    scene.add(stars.points);
    const horizon = createHorizon(scene, config);
    if (G) {
        // (The dome is what there is to see where there is nothing.)
        sky.material.fog = true;
        horizon.group.visible = false;
    }

    // The flashlight, in the hand.
    const T = config.torch;
    const torch = new THREE.SpotLight(T.color, T.intensity, T.reach, T.angle, T.penumbra, T.decay);
    torch.name = 'torch';
    torch.position.set(T.hand.x, T.hand.y, T.hand.z);
    torch.target.position.set(T.hand.x, T.hand.y, T.hand.z - 1);
    camera.add(torch);
    camera.add(torch.target);
    torch.castShadow = Boolean(shadows);
    const size = mobile ? T.shadow.mobile : T.shadow.size;
    torch.shadow.mapSize.set(size, size);
    torch.shadow.camera.near = T.shadow.near;
    torch.shadow.camera.far = T.reach;
    torch.shadow.bias = T.shadow.bias;
    torch.shadow.normalBias = T.shadow.normalBias;

    // The fire.
    const F = config.fire;
    const fire = new THREE.PointLight(F.color, fireIntensity(1, config), F.cutoff, F.decay);
    fire.name = 'fire';
    fire.position.set(F.at.x, F.at.y, F.at.z);
    scene.add(fire);

    // The night's own light.
    const fill = new THREE.HemisphereLight(N.fill.sky, N.fill.ground, N.fill.intensity);
    fill.name = 'night-fill';
    scene.add(fill);

    // Dark until asked for.
    const L = config.flare;
    const flare = new THREE.PointLight(L.color, 0, L.cutoff, L.decay);
    flare.name = 'flare';
    flare.position.set(0, L.height, 0);
    scene.add(flare);

    const B = config.flash;
    const flash = new THREE.DirectionalLight(B.color, 0);
    flash.name = 'flash';
    const flat = Math.cos(B.elevation);
    const flashFrom = (bearing) => flash.position.set(
        Math.sin(bearing) * flat * 100, Math.sin(B.elevation) * 100, -Math.cos(bearing) * flat * 100
    );
    flashFrom(B.bearing);
    scene.add(flash);

    // The burning sticks: as many lights as may burn at once.
    // THE SUN (config `night.morning.sun`): a disc and its glow, behind
    // every tree and drawn after the sky, so it is seen through the bare
    // woods and nothing of it is in front of anything. Its light is the
    // lightning's lamp (`applyNight`).
    const U = N.morning.sun;
    const sun = new THREE.Group();
    sun.name = 'sun';
    const sunPart = (radius, inner, outer) => {
        const geometry = new THREE.CircleGeometry(radius, 28);
        const count = geometry.attributes.position.count;
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            // The first corner is the middle, and the rest are the rim.
            const c = i === 0 ? inner : outer;
            colors[i * 3] = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
        }
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        const part = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
            color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, fog: false,
            blending: THREE.AdditiveBlending
        }));
        part.renderOrder = 1001;
        part.frustumCulled = false;
        return part;
    };
    const sunRadius = Math.tan(U.size / 2) * U.out;
    const none = new THREE.Color(0, 0, 0);
    const sunHalo = sunPart(sunRadius * U.halo, new THREE.Color(U.glow), none);
    const sunDisc = sunPart(sunRadius, new THREE.Color(U.color), new THREE.Color(U.color));
    sun.add(sunHalo);
    sun.add(sunDisc);
    sun.visible = false;
    scene.add(sun);
    const sunColor = new THREE.Color(U.color);
    const flashColor = new THREE.Color(B.color);
    const eyeAt = new THREE.Vector3(0, config.seat.eyeHeight, 0);

    /** Where the sun is and how much of it there is, for how far the day
     *  has come up: `{ x, y, z, share, elevation }`. */
    function sunNow() {
        const elevation = U.from + (U.to - U.from) * morning;
        const flat = Math.cos(elevation) * U.out;
        return {
            x: Math.sin(U.bearing) * flat,
            y: config.seat.eyeHeight + Math.sin(elevation) * U.out,
            z: -Math.cos(U.bearing) * flat,
            share: Math.max(0, Math.min(1, morning * 1.6)),
            elevation
        };
    }

    const K = config.brand;
    const brands = [];
    for (let i = 0; i < K.most; i++) {
        const light = new THREE.PointLight(K.color, 0, K.cutoff, K.decay);
        light.name = `brand-${i}`;
        light.position.set(0, K.lamp, 0);
        scene.add(light);
        brands.push(light);
    }

    let brightness = N.brightness.start;
    let filled = true;
    let flashing = 0;
    // How much of the last light is left, 1 (dusk) to 0 (night), and how
    // far the day has come up over it, 0 to 1.
    let dusk = 0;
    let morning = 0;
    const cold = new THREE.Color(N.fill.sky);
    const gray = new THREE.Color(N.morning.gray);
    let skyDrawn = 0;
    // How closed the sky is, 0 to 1, and what the stars were last drawn at.
    let cloud = 0;
    // What the eye has of the fog, and how much flashlight there is in it.
    let eyes = 1;
    let beam = 0;
    let starsDrawn = '';
    const starColor = new THREE.Color(config.weather.stars.color);

    /** The stars, as bright as the night, the cloud and the visitor's own
     *  screen have them. Written only when something has moved. */
    function applyStars() {
        const T = config.weather.stars;
        const out = (1 - (1 - T.dusk) * dusk) * (1 - Math.min(1, morning * 3)) * brightness;
        const key = `${out.toFixed(3)}|${cloud.toFixed(3)}`;
        if (key === starsDrawn) return;
        starsDrawn = key;
        let seen = 0;
        stars.spots.forEach((star, i) => {
            const level = star.glow * starShare(star, cloud) * out;
            seen += level;
            stars.colors[i * 3] = starColor.r * level;
            stars.colors[i * 3 + 1] = starColor.g * level;
            stars.colors[i * 3 + 2] = starColor.b * level;
        });
        stars.geometry.attributes.color.needsUpdate = true;
        // A sky that is closed is not drawn.
        stars.points.visible = !G && seen > 0;
    }

    function applyNight() {
        // THE SUN, and its light: the lightning's lamp, which is dark
        // unless there is a stroke, turned to where the sun is.
        const up = sunNow();
        sun.visible = morning > 0;
        if (sun.visible) {
            sun.position.set(up.x, up.y, up.z);
            sun.lookAt(eyeAt);
            sunHalo.material.color.setScalar(up.share * 0.8);
            sunDisc.material.color.setScalar(up.share);
        }
        if (morning > 0 && flashing === 0) {
            flash.color.copy(sunColor);
            flash.position.set(up.x, Math.max(4, up.y), up.z);
            flash.intensity = U.light * up.share * brightness;
        } else {
            flash.color.copy(flashColor);
            flash.intensity = B.level * flashing;
        }
        const lit = filled ? brightness : 0;
        const D = N.dusk;
        const M = N.morning;
        // The day rises FROM the last light, so it counts on top of it.
        const last = Math.max(dusk, morning);
        // THE LAST LIGHT IS THE NIGHT'S OWN, STRONGER: the same cold fill
        // and the same sky, and a fade to black that begins farther out.
        fill.intensity = N.fill.intensity * lit * (1 + (D.fill - 1) * last + (M.fill - D.fill) * morning);
        fill.color.copy(cold).lerp(gray, M.tint * morning);
        const near = N.fade.near + (D.near - N.fade.near) * last + (M.near - D.near) * morning;
        const reach = N.fade.far + (D.far - N.fade.far) * last + (M.far - D.far) * morning;
        // A flash shows the sky, and lets what stands far off show too.
        const far = filled ? reach : lens.far * 4;
        fade.near = filled ? near : lens.far * 2;
        fade.far = far + (lens.far - far) * Math.min(1, flashing);
        if (G) {
            const [r, g, b] = fogColor(eyes * brightness, flashing, G);
            fade.color.setRGB(Math.min(1, r), Math.min(1, g), Math.min(1, b), THREE.SRGBColorSpace);
            // (A flashlight is nothing in the lightning.)
            fade.near = beam * (1 - Math.min(1, flashing));
            fade.far = G.far;
        }
        // THE SKY: the night's own, brighter in the last light, and in the
        // morning each corner of the dome on its way to the day's color.
        const gain = brightness * (1 + (D.sky - 1) * last) * (1 + B.skyGain * Math.min(1, flashing));
        if (morning !== skyDrawn) {
            skyDrawn = morning;
            const colors = sky.geometry.attributes.color;
            const from = sky.userData.night;
            const to = sky.userData.day;
            if (colors && colors.array && from && to) {
                // (With no day in it the corners are the night's own, and
                // the material's one color below is what brightens them.)
                for (let i = 0; i < from.length; i++) {
                    colors.array[i] = morning > 0 ? from[i] * gain * (1 - morning) + to[i] * brightness * morning : from[i];
                }
                colors.needsUpdate = true;
            }
        }
        // (By day the corners carry their own brightness, above.)
        sky.material.color.setScalar(morning > 0 ? 1 : gain);
        horizon.light({ gain, brightness, cloud, morning });
        applyStars();
    }

    /** The fire for a fuel level: the rule's intensity, times `shimmer`
     *  (1 is still), with a gust's `dip` drawing the circle in. */
    function setFire(fuel, { shimmer = 1, dip = 0 } = {}) {
        fire.intensity = fireIntensity(fuel, config, dip) * shimmer;
    }

    /** The flashlight, on or off, at a `share` of its strength, and drawn
     *  in by `focus`, 0 to 1 (light.js `focusOf`: the rule's own numbers,
     *  so the cone on the screen is the cone that holds them). */
    function setTorch(on, share = 1, focus = 0) {
        const drawn = focusOf(focus, T);
        if (torch.angle !== drawn.angle) torch.angle = drawn.angle;
        torch.intensity = on ? T.intensity * Math.max(0, share) * drawn.gain : 0;
        // (Nothing is in the shadow of a light that is out, and three of them
        // running are as much as a phone can draw once.)
        torch.shadow.autoUpdate = torch.intensity > 0;
    }

    /** The visitor's brightness: the night's fill and the sky. */
    function setBrightness(value) {
        brightness = Math.max(N.brightness.least, Math.min(N.brightness.most, value));
        applyNight();
    }

    /** The night's fill and its fade to black, or neither: pure black
     *  beyond the lights (the look proof compares the two). */
    function setFill(on) {
        filled = Boolean(on);
        applyNight();
    }

    /** How much of the last light is left, from 1 (dusk) to 0 (night). */
    function setDusk(share) {
        dusk = Math.max(0, Math.min(1, share));
        applyNight();
    }

    /** How far the day has come up, from 0 (none of it) to 1. */
    function setMorning(share) {
        morning = Math.max(0, Math.min(1, share));
        applyNight();
    }

    /** An unsteady hand: `sway` is `{ x, y }`, radians the beam leans to
     *  the right and up off the line of sight (light.js `beamAxis`). */
    function setSway(sway) {
        const lean = swayLocal(sway);
        torch.target.position.set(T.hand.x + lean.x, T.hand.y + lean.y, T.hand.z + lean.z);
    }

    /**
     * The flashlight in somebody's hand and not the viewer's, for a picture
     * with the visitor in it (bodyview.js): `{ x, y, z, yaw, pitch }`, or
     * null to have it back. The same lamp, so nothing is made for it.
     */
    const carrier = new THREE.Group();
    carrier.name = 'carrier';
    carrier.rotation.order = 'YXZ';
    scene.add(carrier);
    function carry(at) {
        const holder = at ? carrier : camera;
        holder.add(torch);
        holder.add(torch.target);
        const from = at ? { x: 0, y: 0, z: 0 } : T.hand;
        torch.position.set(from.x, from.y, from.z);
        torch.target.position.set(from.x, from.y, from.z - 1);
        if (!at) return;
        carrier.position.set(at.x, at.y, at.z);
        carrier.rotation.set(at.pitch, -at.yaw, 0);
    }

    /**
     * WHAT A CAMERA THAT SEES IN THE DARK SEES BY (trailcam.js): a lamp at
     * the camera, `{ x, y, z, reach }`, that is as bright as the holding
     * light `reach` meters off, or null for none. It is the flare's, which a
     * walk has no use for, so again nothing is made.
     */
    function setNightEye(at) {
        flare.color.set(at ? 0xffffff : L.color);
        flare.intensity = at ? config.light.hold * at.reach ** L.decay : 0;
        if (at) flare.position.set(at.x, at.y, at.z);
        else flare.position.set(0, L.height, 0);
    }

    /** The burning sticks, as light.js `lightFrom` has them: each
     *  `{ x, y, z, intensity }`. A light with no stick is dark. */
    function setBrands(list) {
        brands.forEach((light, i) => {
            const one = list && list[i];
            light.intensity = one ? one.intensity : 0;
            if (one) light.position.set(one.x, one.y, one.z);
        });
    }

    /** A flare over the clearing: the `share` of its light it is giving, 0
     *  to 1, or plain yes or no. */
    function setFlare(share) {
        flare.intensity = flareIntensity(config) * Math.max(0, Math.min(1, Number(share) || 0));
    }

    /** A flash of lightning, from 0 (none) to 1, and the `bearing` its
     *  light comes from, if it is not the proof's. */
    function setFlash(level, bearing = null) {
        const next = Math.max(0, level);
        if (bearing !== null && next > 0) flashFrom(bearing);
        if (next === flashing) return;
        flashing = next;
        flash.intensity = B.level * flashing;
        applyNight();
    }

    /** What there is to see of the fog (fog.js `stepEyes`), 0 to 1, and how
     *  much of the flashlight is in it. */
    function setFog(level, light = 0) {
        if (!G || (level === eyes && light === beam)) return;
        eyes = level;
        beam = light;
        applyNight();
    }

    /** How closed the sky is, 0 (every star) to 1 (none). */
    function setCloud(share) {
        const next = Math.max(0, Math.min(1, share));
        // A sky that has finished closing is closed, however small the step.
        if (Math.abs(next - cloud) < 0.004 && next !== 1 && next !== 0) return;
        if (next === cloud) return;
        cloud = next;
        horizon.light({ cloud });
        applyStars();
    }

    /** The clouds, `delta` seconds on in this much `wind`, 0 to 1. */
    function blowClouds(delta, wind, options) {
        horizon.drift(delta, wind, options);
    }

    /** Whether there is a moon tonight. */
    function setMoon(on) {
        horizon.setMoon(on);
    }

    applyNight();
    return {
        scene, camera, fade, sky, stars: stars.points, torch, fire, fill, flare, flash, brands, sun, sunNow, horizon,
        setFire, setTorch, setBrightness, setFill, setDusk, setMorning, setSway, setBrands, setFlare, setFlash, setCloud, setMoon, blowClouds, carry, setNightEye, setFog
    };
}

/**
 * The stage on a canvas: `buildScene` plus the renderer and the shared
 * adaptive resolution part. `resize()` on every change of window shape and
 * `draw(delta)` once a frame.
 */
export function createStage(canvas, config, { mobile = false, shadows = true } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = Boolean(shadows);
    // (The soft kind was retired in r186: PCF is the soft one now, as the
    // shared scene part has it.)
    renderer.shadowMap.type = mobile ? THREE.BasicShadowMap : THREE.PCFShadowMap;

    const ceiling = () => Math.min(window.devicePixelRatio || 1,
        mobile ? config.render.mobilePixelRatio : config.render.maxPixelRatio);
    const resolution = createResolution({ renderer, ceiling, quality: config.quality });

    const built = buildScene(config, { aspect: window.innerWidth / window.innerHeight, mobile, shadows });
    let zoom = 1;

    // A size of its own, in pixels, while a picture or a video is made of
    // it (`frameAs`), or null for the window's.
    let framed = null;
    // And a lens of its own (`setLens`), as tall as this in degrees.
    let lens = null;
    const tall = () => (lens === null ? zoomedFov(fovFor(built.camera.aspect, config.lens), zoom) : lens);

    function resize() {
        const aspect = framed ? framed.width / framed.height : window.innerWidth / window.innerHeight;
        built.camera.aspect = aspect;
        built.camera.fov = tall();
        built.camera.updateProjectionMatrix();
        if (framed) {
            // Exactly that many pixels, and none of the canvas's place on
            // the page changed.
            renderer.setPixelRatio(1);
            renderer.setSize(framed.width, framed.height, false);
        } else {
            resolution.apply();
        }
    }

    /**
     * DRAW AT A SIZE OF ITS OWN, `{ width, height }` in pixels, for a
     * picture or a video made of the scene (main.js, the share card), or
     * back at the window's with nothing. The lens is the one a view of that
     * shape has, so what is made is what a visitor holding a screen that
     * shape would see. While it holds, a slow frame does not make the
     * picture coarser: a video is not the place to save pixels.
     */
    function frameAs(size) {
        const ok = size && size.width > 0 && size.height > 0;
        framed = ok ? { width: Math.round(size.width), height: Math.round(size.height) } : null;
        resize();
        return framed;
    }

    /** Zoom the view: the lens narrows, and nothing else changes. The
     *  flashlight is as wide as it was. */
    function setZoom(next) {
        const want = next > 0 ? next : 1;
        if (want === zoom) return;
        zoom = want;
        built.camera.fov = tall();
        built.camera.updateProjectionMatrix();
    }

    /** A camera that is not the visitor's eye has a lens that is not theirs:
     *  its whole height in degrees, or null for theirs. */
    function setLens(fov) {
        if (fov === lens) return;
        lens = fov;
        built.camera.fov = tall();
        built.camera.updateProjectionMatrix();
    }

    function draw(delta) {
        if (!framed) resolution.sample(delta);
        renderer.render(built.scene, built.camera);
    }

    resize();
    return { ...built, renderer, resolution, resize, draw, setZoom, setLens, frameAs };
}
