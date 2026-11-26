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
 *    AND THE FOG IS A BANK, NOT A WALL (Steve's QA of E1: the fog hid the
 *    whole city). The same patch gives every vertex its height above the
 *    airfield, and the fog is as thick as ever up to the bank's top and
 *    only haze above it, so the skyline stands up out of the fog. Every
 *    measured thing in the game is a walker's height or less, and is in
 *    the bank, fogged exactly as before (field.js fogAt).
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
 *
 * THE LOOK CHANGES THROUGH A RUN (TASKS E1), and none of the four facts is
 * touched by it. A storm comes in (weather.js), and `setLook` sets the fog's
 * color, the sky, the sun and the fill from it each frame. The dome does not
 * keep a copy of the fog's color to fall out of step with: each vertex
 * carries only HOW FAR UP THE GRADIENT it is, 0 across the flat band, and
 * the shader mixes from the fog's color to the zenith's by that. So the
 * band is the fog's color whatever that color is, by construction.
 *
 * A FLASH OF LIGHTNING IS A LOOK TOO (weather.js flashed): the fog and the
 * sky brighten together, and the fog's far distance eases out, so what
 * stands in the fog is dark against it for as long as the flash lasts. It
 * is the only thing that ever moves the fog's distances, and at a flash of
 * zero they are the config's.
 */

import { createResolution } from '../../shared/js/resolution-1.0.0.min.js';
import { lookAt } from './weather.min.js';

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

/**
 * The vertical field of view, in degrees, through a sight that magnifies
 * `zoom` times: the frame is `zoom` times as tall, measured as a tangent,
 * so a thing in the middle of the frame is drawn exactly `zoom` times its
 * size (a frame share is a tangent, not an angle).
 */
export function zoomedFov(fov, zoom) {
    const k = zoom > 0 ? zoom : 1;
    return 2 * Math.atan(Math.tan(fov * DEG / 2) / k) / DEG;
}

const FOG_AXIS = 'vFogDepth = - mvPosition.z;';
const FOG_DISTANCE = 'vFogDepth = length( mvPosition.xyz );';
// How high a vertex is above the airfield: its place in the camera's frame,
// turned back into the world's. (The second column of the view matrix is
// the world's up as the camera sees it.)
const FOG_HEIGHT = 'vFogHeight = dot( viewMatrix[ 1 ].xyz, mvPosition.xyz ) + cameraPosition.y;';
const FOG_VARYING = 'varying float vFogDepth;';
const FOG_HEIGHT_VARYING = 'varying float vFogHeight;';
const FOG_FACTOR = 'float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );';

/** A number as GLSL will read it: always with a decimal point. */
const glsl = (value) => Number(value).toFixed(4);

/**
 * The fog's own lines of shader, for a bank (config `fog.bank`): the bank's
 * curve, the haze above it, how far under the bank's top this pixel is, and
 * the mix. field.js `fogAt` is the same arithmetic as plain numbers.
 */
export function bankFactor(bank) {
    return [
        'float fogBank = smoothstep( fogNear, fogFar, vFogDepth );',
        `float fogHaze = min( fogBank, ${glsl(bank.haze.most)} * smoothstep( fogNear * ${glsl(bank.haze.near)}, fogFar * ${glsl(bank.haze.far)}, vFogDepth ) );`,
        `float fogLow = 1.0 - smoothstep( ${glsl(bank.top[0])}, ${glsl(bank.top[1])}, vFogHeight );`,
        'float fogFactor = mix( fogHaze, fogBank, fogLow );'
    ].join('\n\t\t');
}

/**
 * Make three's fog this scene's: measured from the eye rather than along
 * the camera's axis (fact 2 above), and a bank with haze over it rather
 * than a wall (`bank`, the config's `fog.bank`). Edits three's own shader
 * chunks, once, before any material compiles, so every built-in material
 * is fogged the same way. Returns false, having changed nothing, if any
 * line it replaces is not there, which is what a three.js upgrade that
 * reworded one would look like, and a test holds that they are.
 */
export function patchFog(three, bank) {
    const chunks = three && three.ShaderChunk;
    if (!chunks || typeof chunks.fog_vertex !== 'string') return false;
    if (chunks.fog_vertex.includes(FOG_DISTANCE)) return true;
    if (!chunks.fog_vertex.includes(FOG_AXIS)) return false;
    const whole = [chunks.fog_pars_vertex, chunks.fog_pars_fragment].every((text) => typeof text === 'string' && text.includes(FOG_VARYING))
        && typeof chunks.fog_fragment === 'string' && chunks.fog_fragment.includes(FOG_FACTOR);
    if (!whole) return false;
    chunks.fog_vertex = chunks.fog_vertex.replace(FOG_AXIS, `${FOG_DISTANCE}\n\t${FOG_HEIGHT}`);
    chunks.fog_pars_vertex = chunks.fog_pars_vertex.replace(FOG_VARYING, `${FOG_VARYING}\n\t${FOG_HEIGHT_VARYING}`);
    chunks.fog_pars_fragment = chunks.fog_pars_fragment.replace(FOG_VARYING, `${FOG_VARYING}\n\t${FOG_HEIGHT_VARYING}`);
    chunks.fog_fragment = chunks.fog_fragment.replace(FOG_FACTOR, bankFactor(bank));
    return true;
}

/** A 0xrrggbb number as [r, g, b], each 0 to 1, as seen on the screen. */
export function rgbOf(hex) {
    return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

/**
 * How far up the sky's gradient a point `elevation` degrees above the
 * horizon is: 0 all the way across the flat band, which is the fog's own
 * color, easing to 1 at the zenith's.
 */
export function skyRise(elevation, sky) {
    if (elevation <= sky.flatTo) return 0;
    const t = Math.min(1, (elevation - sky.flatTo) / (sky.zenithAt - sky.flatTo));
    return t * t * (3 - 2 * t);
}

/**
 * The sky's color `elevation` degrees above the horizon, as seen on the
 * screen: the fog's own color to `flatTo`, then easing to the zenith.
 */
export function skyColorAt(elevation, sky, fogColor) {
    const low = rgbOf(fogColor);
    const high = rgbOf(sky.zenith);
    const k = skyRise(elevation, sky);
    return low.map((v, i) => v + (high[i] - v) * k);
}

const SKY_COLOR = '#include <color_fragment>';
const SKY_MIX = 'diffuseColor.rgb = mix( uSkyLow, uSkyHigh, mix( vColor.r, vColor.g, uSkyClear ) );';

/**
 * The dome: a sphere seen from inside, drawn last. Each vertex carries how
 * far up the gradient it is (`skyRise`), and `uniforms` holds the two colors
 * the shader mixes between: the fog's, and the zenith's.
 *
 * AND A CLEAR DAY'S GRADIENT BESIDE IT (TASKS T9b, `sky.clear`): blue from
 * just over the horizon, where the storm's keeps the fog's color as high as
 * a titan's head. Red and blue carry the storm's rise, green the clear
 * day's, and `uSkyClear` (the look's `clear`, 0 but at a won run's ending)
 * is how far from the one to the other the shader is.
 */
function buildSky(config, uniforms) {
    const sky = config.sky;
    const geometry = new THREE.SphereGeometry(sky.radius, 32, 24);
    const position = geometry.getAttribute('position');
    const count = Number(position && position.count) || 0;
    const rise = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const y = position.getY(i) / sky.radius;
        const elevation = Math.asin(Math.max(-1, Math.min(1, y))) / DEG;
        rise.fill(skyRise(elevation, sky), i * 3, i * 3 + 3);
        rise[i * 3 + 1] = skyRise(elevation, sky.clear);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(rise, 3));

    const material = new THREE.MeshBasicMaterial({
        vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false
    });
    material.userData.selfFog = true;
    material.onBeforeCompile = (shader) => {
        // Pinned to the far plane: drawn last, it loses the depth test to
        // anything already drawn at any distance and wins only where
        // nothing was.
        shader.vertexShader = shader.vertexShader.replace(
            '#include <project_vertex>',
            '#include <project_vertex>\n\tgl_Position.z = gl_Position.w;'
        );
        // The color is not the vertex's own. It is the fog's, or on the way
        // from it to the zenith's.
        if (typeof shader.fragmentShader === 'string' && shader.fragmentShader.includes(SKY_COLOR)) {
            shader.fragmentShader = shader.fragmentShader
                .replace('#include <common>', '#include <common>\nuniform vec3 uSkyLow;\nuniform vec3 uSkyHigh;\nuniform float uSkyClear;')
                .replace(SKY_COLOR, SKY_MIX);
            if (shader.uniforms) Object.assign(shader.uniforms, uniforms);
        }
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
    patchFog(THREE, config.fog.bank);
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

    const skyLook = {
        uSkyLow: { value: new THREE.Color(config.fog.color) },
        uSkyHigh: { value: new THREE.Color(config.sky.zenith) },
        uSkyClear: { value: 0 }
    };
    const sky = buildSky(config, skyLook);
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

    // Whether the fog is on, or pushed out past everything for the layout
    // capture, and the distances the last look asked for.
    let fogOn = config.fog.on !== false;
    let reach = { near: config.fog.near, far: config.fog.far };
    const applyFog = () => {
        fog.near = fogOn ? reach.near : lens.far * 2;
        fog.far = fogOn ? reach.far : lens.far * 4;
    };
    const SRGB = THREE.SRGBColorSpace;

    /**
     * Set the look (weather.js lookAt, with or without a flash in it): the
     * fog's color and with it the background and the dome's flat band, the
     * zenith, the fog's distances, the sun and the fill.
     */
    function setLook(look) {
        fog.color.setRGB(look.fog[0], look.fog[1], look.fog[2], SRGB);
        scene.background.setRGB(look.fog[0], look.fog[1], look.fog[2], SRGB);
        skyLook.uSkyLow.value.setRGB(look.fog[0], look.fog[1], look.fog[2], SRGB);
        skyLook.uSkyHigh.value.setRGB(look.zenith[0], look.zenith[1], look.zenith[2], SRGB);
        skyLook.uSkyClear.value = look.clear || 0;
        reach = { near: look.near, far: look.far };
        applyFog();
        sun.color.setRGB(look.sun.color[0], look.sun.color[1], look.sun.color[2], SRGB);
        sun.intensity = look.sun.intensity;
        fill.color.setRGB(look.fill.color[0], look.fill.color[1], look.fill.color[2], SRGB);
        fill.groundColor.setRGB(look.fill.ground[0], look.fill.ground[1], look.fill.ground[2], SRGB);
        fill.intensity = look.fill.intensity;
    }

    /** Fog on, or pushed out past everything for the layout capture. */
    function setFog(on) {
        fogOn = Boolean(on);
        applyFog();
    }

    setLook(lookAt(0, config));
    return { scene, camera, fog, sky, skyLook, sun, fill, setLook, setFog };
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
 * adaptive resolution part. `resize()` on every change of window shape and
 * `draw(delta)` once a frame. `setLook` and `setFog` are the scene's own,
 * and `setZoom(zoom)` narrows the lens for the gun's sight.
 */
export function createStage(canvas, config, { mobile = false } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const ceiling = () => Math.min(window.devicePixelRatio || 1,
        mobile ? config.render.mobilePixelRatio : config.render.maxPixelRatio);
    const resolution = createResolution({ renderer, ceiling, quality: config.quality });

    const built = buildScene(config, { aspect: window.innerWidth / window.innerHeight });

    // How far the gun's sight is zoomed in: 1 is the lens's own view.
    let zoom = 1;

    function resize() {
        const aspect = window.innerWidth / window.innerHeight;
        built.camera.aspect = aspect;
        built.camera.fov = zoomedFov(fovFor(aspect, config.lens), zoom);
        built.camera.updateProjectionMatrix();
        resolution.apply();
    }

    /** Zoom the sight: the lens narrows, and nothing else changes. */
    function setZoom(next) {
        const want = next > 0 ? next : 1;
        if (want === zoom) return;
        zoom = want;
        built.camera.fov = zoomedFov(fovFor(built.camera.aspect, config.lens), zoom);
        built.camera.updateProjectionMatrix();
    }

    function draw(delta) {
        resolution.sample(delta);
        renderer.render(built.scene, built.camera);
    }

    resize();
    return { ...built, renderer, resolution, resize, draw, setZoom };
}
