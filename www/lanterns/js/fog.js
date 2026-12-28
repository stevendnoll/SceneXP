// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * fog.js - the fog on the walk (2026-12-26). PURE: numbers, a little
 * arithmetic, and the same arithmetic written out for the graphics card.
 *
 * Steve: "Ideally the user would see the faint light from the lantern through
 * the fog, but other than that the fog can be as thick as possible. The
 * original Silent Hill game on the PS1 used the fog effect extremely well."
 *
 * IT CLOSES COMPLETELY at `far` meters. Past that there is nothing at all to
 * see, so nothing is drawn there: no sky, no moon, no far trees. (That is what
 * pays for the cabin.) The one thing that comes through it is a light, and a
 * lantern's is always the next place to go.
 *
 * IT HAS A COLOR, and that is what makes it frightening. The night used to end
 * in black, and somebody in it was a dark shape on black. Now whoever is out
 * there is A BLACK SHAPE ON GRAY, before there is any light on them.
 *
 *   IT IS PALE WHERE THE FLASHLIGHT IS POINTED (`beam`), as fog is.
 *   IT GOES DARK WITH THE FLASHLIGHT, all at once, and comes back slowly as an
 *   eye would (`eyes`): so nobody is ever seen to go, or to come.
 *   IT IS WHITE IN THE LIGHTNING (`flash`), and they are still black.
 *   THERE IS NONE IN THE CABIN (cabin.js `indoors`).
 *
 * three.js mixes its fog in after the picture is encoded for the screen, so
 * these are screen colors and not light.
 */
import { CABIN, cabinOf, cabinShader, indoors } from './cabin.min.js';

/**
 *   near, far  where it begins and where it is all there is, in meters
 *   color      with the flashlight on, 0 to 255
 *   flash      in the brightest of the lightning
 *   up         how much of it there is straight overhead, where it is darker
 *   beam       how much paler it is down the middle of the beam, and how
 *              tightly (the higher the tighter)
 *   dark       how much of it is left as the flashlight goes, how much the eye
 *              finds again, and over how many seconds
 */
export const FOG = Object.freeze({
    near: 0.5, far: 14, color: [29, 34, 41], flash: [176, 188, 206], up: 0.5, beam: { gain: 0.55, tight: 14 }, dark: { least: 0.1, most: 0.5, seconds: 2.6 }
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t) => t * t * (3 - 2 * t);

/** A material whose light is added to the picture, told so: the fog dims it
 *  and gives it no color. (Under the night's old fade it is the same.) */
export function addsTo(material) {
    material.defines = { ...(material.defines || {}), FOG_ADDS: '' };
    return material;
}

/**
 * The eyes of whoever is looking, which follow the flashlight: `stepEyes`
 * once a drawing, with how much of it there is, 0 to 1, and the time. A time
 * that has gone back (a tape begun again) begins them again. They are at once
 * as good as the light is, and find their way slowly without it.
 */
export const createEyes = () => ({ out: null, at: 0, level: 1 });
export function stepEyes(eyes, light, at, F = FOG) {
    if (light > 0.05) eyes.out = null;
    else if (eyes.out === null || at < eyes.at) eyes.out = at < eyes.at ? at - F.dark.seconds : at;
    eyes.at = at;
    const found = eyes.out === null ? 0 : eyesAt(at - eyes.out, F);
    eyes.level = Math.max(found, F.dark.least + (1 - F.dark.least) * clamp01(light) ** 0.6);
    return eyes.level;
}

/** How much of what is at a point the fog has taken, 0 to 1, from `eye`. */
export function fogBetween(eye, at, cabin = null, F = FOG) {
    const deep = Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z) - indoors(eye, at, cabin);
    return ease(clamp01((deep - F.near) / (F.far - F.near)));
}

/** How pale it is in one direction against another: `rise` is the height of a
 *  direction one unit long, and `along` how nearly it is the way they are
 *  facing (1 is exactly). `beam` is how much of the flashlight there is. */
export function fogShade(rise, along, beam, F = FOG) {
    const up = 1 + (F.up - 1) * ease(clamp01((rise + 0.05) / 0.95));
    return up * (1 + F.beam.gain * beam * Math.max(0, along) ** F.beam.tight);
}

/** What an eye has of it, 0 to 1: all of it with a light, and next to none as
 *  that goes, `since` seconds ago. */
export function eyesAt(since, F = FOG) {
    const D = F.dark;
    return D.least + (D.most - D.least) * ease(clamp01(since / D.seconds));
}

/** Its color on the screen, 0 to 1 each: for how much an eye has of it and
 *  how much lightning there is. */
export function fogColor(eyes, flash, F = FOG) {
    const lit = clamp01(flash);
    return F.color.map((c, i) => (c * eyes + (F.flash[i] - c * eyes) * lit) / 255);
}

const glsl = (value) => (Number.isInteger(value) ? `${value}.0` : String(Number(value.toFixed(4))));

/** three.js's lines, and what they are here. Each is one it has once. */
const SWAPS = (C, F) => {
    const S = cabinShader(C);
    return [
        ['fog_pars_vertex', 'varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vFogAt;'],
        ['fog_vertex', 'vFogDepth = - mvPosition.z;', 'vFogDepth = length( mvPosition.xyz );\n\tvFogAt = mvPosition.xyz;'],
        ['fog_pars_fragment', 'varying float vFogDepth;', `varying float vFogDepth;\n\tvarying vec3 vFogAt;\n${S.indoors}`],
        // (`fogNear` is the one number there is to spare, and carries how much
        // of the flashlight there is. Where it begins is in the text.)
        ['fog_fragment', 'float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );', `vec3 fogWay = transpose( mat3( viewMatrix ) ) * vFogAt;
		float fogFactor = smoothstep( ${glsl(F.near)}, fogFar, length( vFogAt ) - indoors( cameraPosition, cameraPosition + fogWay ) );
		vec3 fogOn = normalize( vFogAt );
		float fogShade = mix( 1.0, ${glsl(F.up)}, smoothstep( -0.05, 0.9, normalize( fogWay ).y ) ) * ( 1.0 + ${glsl(F.beam.gain)} * fogNear * pow( max( 0.0, - fogOn.z ), ${glsl(F.beam.tight)} ) );`],
        // (WHAT IS ADDED TO THE PICTURE has none of the fog's own color to
        // give it, or every raindrop would be a patch of gray: `addsTo`.)
        ['fog_fragment', 'gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );', `gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * fogShade, fogFactor );
		#ifdef FOG_ADDS
		gl_FragColor.rgb -= fogColor * fogShade * fogFactor;
		#endif`],
        // THE FIRE IS THE FIRST POINT OF LIGHT THERE IS (stage.js), and gets
        // out by the door.
        ['lights_pars_begin', 'uniform vec3 ambientLightColor;', `uniform vec3 ambientLightColor;\n${S.throughDoor}\n${S.openSky}`],
        ['lights_fragment_begin', 'getPointLightInfo( pointLight, geometryPosition, directLight );', `getPointLightInfo( pointLight, geometryPosition, directLight );
		#if UNROLLED_LOOP_INDEX == 0
		directLight.color *= throughDoor( cameraPosition + transpose( mat3( viewMatrix ) ) * geometryPosition );
		#endif`],
        // AND THE LIGHTNING DOES NOT GET IN, but by the door and the windows,
        // which is the fog out there gone white.
        ['lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight );
		directLight.color *= openSky( cameraPosition + transpose( mat3( viewMatrix ) ) * geometryPosition );`]
    ];
};

/**
 * Put it into three.js's own shader text, once, before any material is made.
 * ALL OF IT OR NONE: returns false, having changed nothing, if a line it wants
 * is not there exactly once, which is what an upgrade that reworded one would
 * look like (and a test holds that it does not).
 */
export function patchFog(three, cabin = cabinOf(CABIN), F = FOG) {
    const chunks = three && three.ShaderChunk;
    if (!chunks || typeof chunks.fog_vertex !== 'string') return false;
    if (chunks.fog_vertex.includes('vFogAt')) return true;
    const swaps = SWAPS(cabin, F);
    if (!swaps.every(([chunk, was]) => typeof chunks[chunk] === 'string' && chunks[chunk].split(was).length === 2)) return false;
    for (const [chunk, was, is] of swaps) chunks[chunk] = chunks[chunk].replace(was, () => is);
    return true;
}
