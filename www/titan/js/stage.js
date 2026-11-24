// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * stage.js - the renderer, the lens, the fog, the sky and the light.
 *
 * Not the shared scene part, which brings a sun, a moon, clouds and a day
 * and night cycle. This scene is one fixed dusk inside a dust cloud, and its
 * fog, its sky and its light have to agree with each other exactly, so they
 * are built together here.
 *
 * A TITAN DISSOLVES INTO THE FOG ONLY IF THREE THINGS ARE THE SAME COLOR ON
 * THE SCREEN: the fog, the sky behind the titan, and the far ground. Four
 * facts about three.js r186 decide how that is done.
 *
 * 1. FOG IS APPLIED AFTER TONE MAPPING and after the output encode (the
 *    shader ends tonemapping, colorspace, fog). So the fog's color is a
 *    screen color, and any tone curve in front of it makes the lit world and
 *    the fog disagree along the horizon. This scene uses no tone mapping, as
 *    Tornado Alley does, and every color in config.js is the color seen.
 *
 * 2. THREE'S FOG IS MEASURED ALONG THE CAMERA'S AXIS, NOT FROM THE EYE
 *    (`vFogDepth = - mvPosition.z`). For a camera that turns, that is a bug
 *    waiting: a titan 520 meters away, dead ahead, is all but gone, and the
 *    same titan seen at the edge of a wide frame is only 370 meters "deep"
 *    and stands out clearly. It would fade in and out as the visitor swung
 *    the gun, and the HUD's promise never to give away what the fog hides
 *    would mean nothing. `patchFog` swaps that one line for the true
 *    distance, for every built-in material at once.
 *
 * 3. THE SKY MUST BE FOG COLORED WHEREVER A TITAN CAN BE. The tallest
 *    titan's head at the fog line is about 15 degrees above the horizon, so
 *    the dome is flat fog color to `sky.flatTo` (25) and only then begins
 *    its gradient. It draws last and is pinned to the far plane, like every
 *    dome on the site.
 *
 * 4. A GLOWING THING MUST FADE TO BLACK, NOT TO FOG. Fog mixes a pixel
 *    toward the fog color, and an additive material then ADDS that to the
 *    frame, so a distant spark would become a bright patch of haze. Every
 *    material that looks after its own fading says so with
 *    `userData.selfFog`, and tests/titan-fog holds every other material in
 *    the scene to taking scene fog.
 */

import { createResolution } from '../../shared/js/resolution-1.0.0.min.js';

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

/** The horizontal field of view, in degrees, that goes with a vertical one. */
export function acrossFor(aspect, fov) {
    return 2 * Math.atan(Math.tan(fov * DEG / 2) * aspect) / DEG;
}

const FOG_AXIS = 'vFogDepth = - mvPosition.z;';
const FOG_DISTANCE = 'vFogDepth = length( mvPosition.xyz );';

/**
 * Measure fog from the eye rather than along the camera's axis (fact 2
 * above). Edits three's own shader chunk, once, before any material
 * compiles. Returns false if the line it replaces is not there, which is
 * what a three.js upgrade that reworded it would look like, and a test
 * holds that it is.
 */
export function patchFog(three = THREE) {
    const chunks = three && three.ShaderChunk;
    if (!chunks || typeof chunks.fog_vertex !== 'string') return false;
    if (chunks.fog_vertex.includes(FOG_DISTANCE)) return true;
    if (!chunks.fog_vertex.includes(FOG_AXIS)) return false;
    chunks.fog_vertex = chunks.fog_vertex.replace(FOG_AXIS, FOG_DISTANCE);
    return true;
}

/** A 0xrrggbb number as [r, g, b], each 0 to 1, as seen on the screen. */
export function rgbOf(hex) {
    return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

/**
 * The sky's color `elevation` degrees above the horizon, as seen on the
 * screen: the fog's own color to `flatTo`, then easing to the zenith.
 */
export function skyColorAt(elevation, sky, fogColor) {
    const low = rgbOf(fogColor);
    if (elevation <= sky.flatTo) return low;
    const high = rgbOf(sky.zenith);
    const t = Math.min(1, (elevation - sky.flatTo) / (sky.zenithAt - sky.flatTo));
    const k = t * t * (3 - 2 * t);
    return low.map((v, i) => v + (high[i] - v) * k);
}

/** The dome: a sphere seen from inside, colored by height, drawn last. */
function buildSky(config) {
    const sky = config.sky;
    const geometry = new THREE.SphereGeometry(sky.radius, 32, 24);
    const position = geometry.getAttribute('position');
    const count = Number(position && position.count) || 0;
    const colors = new Float32Array(count * 3);
    const linear = new THREE.Color();
    for (let i = 0; i < count; i++) {
        const y = position.getY(i) / sky.radius;
        const elevation = Math.asin(Math.max(-1, Math.min(1, y))) / DEG;
        const [r, g, b] = skyColorAt(elevation, sky, config.fog.color);
        // Vertex colors are read as linear, so the screen color is converted.
        linear.setRGB(r, g, b, THREE.SRGBColorSpace);
        colors[i * 3] = linear.r;
        colors[i * 3 + 1] = linear.g;
        colors[i * 3 + 2] = linear.b;
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.MeshBasicMaterial({
        vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false
    });
    material.userData.selfFog = true;
    // Pinned to the far plane: drawn last, it loses the depth test to
    // anything already drawn at any distance and wins only where nothing was.
    material.onBeforeCompile = (shader) => {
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
 * The scene, the camera, the fog, the sky and the lights, with no renderer,
 * so a test can build all of it on real three and walk what is in it.
 */
export function buildScene(config, { aspect = 16 / 9 } = {}) {
    patchFog();
    const scene = new THREE.Scene();
    const lens = config.lens;

    const camera = new THREE.PerspectiveCamera(fovFor(aspect, lens), aspect, lens.near, lens.far);
    camera.position.set(0, config.seat.eyeHeight, 0);
    camera.rotation.order = 'YXZ';
    // In the scene, so what is parented to it (the gun) is drawn.
    scene.add(camera);

    const fog = new THREE.Fog(config.fog.color, config.fog.near, config.fog.far);
    scene.fog = fog;
    // What the dome does not cover is this color too.
    scene.background = new THREE.Color(config.fog.color);

    const sky = buildSky(config);
    sky.position.set(0, config.seat.eyeHeight, 0);
    scene.add(sky);

    const L = config.light;
    const sun = new THREE.DirectionalLight(L.sun.color, L.sun.intensity);
    const flat = Math.cos(L.sun.elevation);
    sun.position.set(
        Math.sin(L.sun.bearing) * flat * 1000,
        Math.sin(L.sun.elevation) * 1000,
        -Math.cos(L.sun.bearing) * flat * 1000
    );
    sun.name = 'sun';
    scene.add(sun);
    const fill = new THREE.HemisphereLight(L.sky.color, L.sky.ground, L.sky.intensity);
    fill.name = 'sky-fill';
    scene.add(fill);

    return { scene, camera, fog, sky, sun, fill };
}

/** Point the camera: `yaw` to the right and `pitch` up, both radians. */
export function aimCamera(camera, yaw, pitch) {
    camera.rotation.set(pitch, -yaw, 0);
}

/**
 * The unit direction the gun points for a yaw and a pitch, as plain
 * numbers: the same direction `aimCamera` turns the camera to.
 */
export function aimDirection(yaw, pitch) {
    const flat = Math.cos(pitch);
    return { x: Math.sin(yaw) * flat, y: Math.sin(pitch), z: -Math.cos(yaw) * flat };
}

/**
 * A vector given in the camera's own frame (x right, y up, -z ahead), in the
 * world's, for a yaw and a pitch. The same turn `aimCamera` makes, as plain
 * numbers, so where the muzzle is can be worked out without a renderer.
 */
export function turnByAim(local, yaw, pitch) {
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const y = local.y * cp - local.z * sp;
    const z = local.y * sp + local.z * cp;
    return { x: cy * local.x - sy * z, y, z: sy * local.x + cy * z };
}

/** Where a point fixed to the gun is in the world, for a yaw and a pitch. */
export function gunPoint(local, yaw, pitch, eyeHeight) {
    const v = turnByAim(local, yaw, pitch);
    return { x: v.x, y: v.y + eyeHeight, z: v.z };
}

/**
 * The stage on a canvas: `buildScene` plus the renderer and the shared
 * adaptive resolution part. `resize()` on every change of window shape,
 * `draw(delta)` once a frame, and `setFog(on)` for the layout capture.
 */
export function createStage(canvas, config, { mobile = false } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const ceiling = () => Math.min(window.devicePixelRatio || 1,
        mobile ? config.render.mobilePixelRatio : config.render.maxPixelRatio);
    const resolution = createResolution({ renderer, ceiling, quality: config.quality });

    const built = buildScene(config, { aspect: window.innerWidth / window.innerHeight });

    function resize() {
        const aspect = window.innerWidth / window.innerHeight;
        built.camera.aspect = aspect;
        built.camera.fov = fovFor(aspect, config.lens);
        built.camera.updateProjectionMatrix();
        resolution.apply();
    }

    function draw(delta) {
        resolution.sample(delta);
        renderer.render(built.scene, built.camera);
    }

    /** Fog on, or pushed out past everything for the layout capture. */
    function setFog(on) {
        built.fog.near = on ? config.fog.near : config.lens.far * 2;
        built.fog.far = on ? config.fog.far : config.lens.far * 4;
    }

    resize();
    return { ...built, renderer, resolution, resize, draw, setFog };
}
