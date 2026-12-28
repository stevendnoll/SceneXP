// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stage.js - the renderer, the lens, the lights and the fog.
 *
 * THE LIGHTS HERE ARE THE RULE'S LIGHTS (PLANNING 4). light.js works out
 * how much light reaches a point with three.js's own arithmetic, and this
 * file builds the real lights from the same config numbers and the same
 * solved intensities, so somebody who looks lit is somebody who is.
 * tests/nightmare-stage reads these lights back and holds them to the rule.
 *
 *   THE FLASHLIGHT  A spotlight carried by the camera, in the hand and not
 *                   at the eye (a light at the eye hides every shadow it
 *                   casts behind the thing that casts it). Its target is
 *                   one meter ahead of the hand, so the beam runs beside
 *                   the line of sight, not across it. It is the one light
 *                   that casts shadows.
 *   THE FIRE        A point light in the cabin's hearth. Its intensity
 *                   follows the fuel through light.js `fireIntensity`,
 *                   times a small fast shimmer that is picture only.
 *   THE NIGHT       A hemisphere fill so low an unlit figure is barely
 *                   there. The visitor's brightness setting scales it and
 *                   the sky, and nothing else.
 *   THE LANTERNS    As many point lights as may burn at once (`setLamps`),
 *                   each given the place and the intensity the rule itself
 *                   works with (walkview.js).
 *
 * and two that are dark until asked for: a flash of lightning (`setFlash`,
 * which comes from the side the stroke fell on), and what the trail camera
 * sees by (`setNightEye`). All of them are in the scene from the start, so the
 * first of any does not stop the page to build every shader again.
 *
 * THE FLASHLIGHT CAN SHAKE (`setSway`): its target is moved off the line
 * of sight by exactly the lean the rule measures with (light.js
 * `swayLocal`), so a trembling beam still lights what it holds.
 *
 * WHAT IS FAR OFF IS THE COLOR OF THE FOG (fog.js), and so is the sky, which
 * is a dome round the eye. three.js mixes its fog in AFTER THE OUTPUT ENCODE,
 * so the fog's color is a screen color.
 *
 * NO TONE MAPPING (PLANNING 4.6). A dark scene lives in the toe of a filmic
 * curve, where what a number draws cannot be predicted. Without one, a
 * surface draws at exactly sRGB( albedo * light / PI ), and every lit
 * material sets three's `dithering` flag so the dark gradients do not band.
 */

import { createResolution } from '../../shared/js/resolution-1.0.0.min.js';
import { fireIntensity, swayLocal } from './light.min.js';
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
    // (In the fog like everything else: the dome is what there is to see where
    // there is nothing.)
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: true, depthWrite: false });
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
    return dome;
}

/**
 * The scene, the camera, the lights and the fog, with no renderer, so a
 * test can build all of it on real three.js and read it back.
 *
 * `shadows` is whether the beam casts them. Where it does not, the rule
 * gives up the cover of a trunk with it (config `torch.cover`, which the
 * caller sets the same way).
 */
export function buildScene(config, { aspect = 16 / 9, mobile = false, shadows = true } = {}) {
    const G = config.night.fog;
    patchFog(THREE, cabinOf(config.camp.cabin), G);
    const scene = new THREE.Scene();
    const lens = config.lens;
    const N = config.night;

    const camera = new THREE.PerspectiveCamera(fovFor(aspect, lens), aspect, lens.near, lens.far);
    camera.position.set(0, config.seat.eyeHeight, 0);
    camera.rotation.order = 'YXZ';
    // In the scene, so what is parented to it (the flashlight) is drawn.
    scene.add(camera);

    scene.background = new THREE.Color(0x000000);
    const fade = new THREE.Fog(0x000000, 0, G.far);
    scene.fog = fade;

    const sky = buildSky(config);
    sky.position.set(0, config.seat.eyeHeight, 0);
    scene.add(sky);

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
    const L = config.nightEye;
    const nightEye = new THREE.PointLight(0xffffff, 0, L.cutoff, L.decay);
    nightEye.name = 'night-eye';
    scene.add(nightEye);

    const B = config.flash;
    const flash = new THREE.DirectionalLight(B.color, 0);
    flash.name = 'flash';
    const flat = Math.cos(B.elevation);
    const flashFrom = (bearing) => flash.position.set(
        Math.sin(bearing) * flat * 100, Math.sin(B.elevation) * 100, -Math.cos(bearing) * flat * 100
    );
    flashFrom(0);
    scene.add(flash);

    // The lanterns: as many lights as may burn at once.
    const K = config.lamps;
    const lamps = [];
    for (let i = 0; i < K.most; i++) {
        const light = new THREE.PointLight(K.color, 0, K.cutoff, K.decay);
        light.name = `lamp-${i}`;
        scene.add(light);
        lamps.push(light);
    }

    let brightness = N.brightness.start;
    let flashing = 0;
    // What the eye has of the fog, and how much flashlight there is in it.
    let eyes = 1;
    let beam = 0;

    function applyNight() {
        fill.intensity = N.fill.intensity * brightness;
        const [r, g, b] = fogColor(eyes * brightness, flashing, G);
        fade.color.setRGB(Math.min(1, r), Math.min(1, g), Math.min(1, b), THREE.SRGBColorSpace);
        // (A flashlight is nothing in the lightning.)
        fade.near = beam * (1 - Math.min(1, flashing));
        sky.material.color.setScalar(brightness * (1 + B.skyGain * Math.min(1, flashing)));
    }

    /** The fire for a fuel level: the rule's intensity, times `shimmer`
     *  (1 is still). */
    function setFire(fuel, shimmer = 1) {
        fire.intensity = fireIntensity(fuel, config) * shimmer;
    }

    /** The flashlight, on or off, at a `share` of its strength. */
    function setTorch(on, share = 1) {
        torch.intensity = on ? T.intensity * Math.max(0, share) : 0;
        // (Nothing is in the shadow of a light that is out, and three of them
        // running are as much as a phone can draw once.)
        torch.shadow.autoUpdate = torch.intensity > 0;
    }

    /** The visitor's brightness: the night's fill and the sky. */
    function setBrightness(value) {
        brightness = Math.max(N.brightness.least, Math.min(N.brightness.most, value));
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
     * light `reach` meters off, or null for none.
     */
    function setNightEye(at) {
        nightEye.intensity = at ? config.light.hold * at.reach ** L.decay : 0;
        if (at) nightEye.position.set(at.x, at.y, at.z);
    }

    /** The lanterns: each `{ x, y, z, intensity }`. A light with no lantern is
     *  dark. */
    function setLamps(list) {
        lamps.forEach((light, i) => {
            const one = list && list[i];
            light.intensity = one ? one.intensity : 0;
            if (one) light.position.set(one.x, one.y, one.z);
        });
    }

    /** A flash of lightning, from 0 (none) to 1, and the `bearing` its
     *  light comes from. */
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
        if (level === eyes && light === beam) return;
        eyes = level;
        beam = light;
        applyNight();
    }

    applyNight();
    return {
        scene, camera, fade, sky, torch, fire, fill, nightEye, flash, lamps,
        setFire, setTorch, setBrightness, setSway, setLamps, setFlash, carry, setNightEye, setFog
    };
}

/**
 * The stage on a canvas: `buildScene` plus the renderer and the shared
 * adaptive resolution part. `resize()` on every change of window shape,
 * `draw(delta)` once a frame, and `rest(delta)` in its place when there is a
 * card over all of it. `hasChanged()` is whether it has been sized or its
 * brightness set since it was last drawn.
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
    // AS LARGE AS THE CANVAS IS ON THE PAGE, which is not always the window. A
    // phone with its address bar showing has a canvas and a window of two
    // heights, and a picture made for the one and stretched over the other has
    // its middle, and the flashlight, too low.
    const box = () => [canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight];
    let fitted = box();
    const resolution = createResolution({ renderer, ceiling, size: box, quality: mobile ? { ...config.quality, ...config.mobileQuality } : config.quality });

    const built = buildScene(config, { aspect: fitted[0] / fitted[1], mobile, shadows });
    let zoom = 1;
    // Whether anything that is not the walk's has changed the picture since it
    // was last drawn, and how many times it has been.
    let changed = true;
    let drawn = 0;

    // A size of its own, in pixels, while a picture or a video is made of
    // it (`frameAs`), or null for the window's.
    let framed = null;
    // And a lens of its own (`setLens`), as tall as this in degrees.
    let lens = null;
    const tall = () => (lens === null ? zoomedFov(fovFor(built.camera.aspect, config.lens), zoom) : lens);

    function resize() {
        fitted = box();
        changed = true;
        const aspect = framed ? framed.width / framed.height : fitted[0] / fitted[1];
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

    /** Fit the picture to its place again, if that has changed. (To be sized is
     *  to be wiped, so it is not done for nothing.) */
    function refit() {
        const now = box();
        if (now[0] !== fitted[0] || now[1] !== fitted[1]) resize();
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
        changed = false;
        drawn += 1;
        renderer.render(built.scene, built.camera);
    }
    /** A frame that is not drawn, because nobody could see it. */
    function rest(delta) {
        if (!framed) resolution.rest(delta);
    }
    function setBrightness(value) {
        changed = true;
        built.setBrightness(value);
    }

    resize();
    return { ...built, renderer, resolution, resize, refit, draw, rest, setBrightness, setZoom, setLens, frameAs, size: () => [...fitted], hasChanged: () => changed, drawn: () => drawn };
}
