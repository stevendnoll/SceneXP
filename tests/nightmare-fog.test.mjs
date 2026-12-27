// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The fog on the walk (fog.js, 2026-12-26). Steve: "Ideally the user would see
 * the faint light from the lantern through the fog, but other than that the
 * fog can be as thick as possible."
 *
 * What is held is that it does close, that it is a color to be a black shape
 * on, that it goes with the flashlight, and that the text three.js is given
 * says what this says, in the release of three.js the page has.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const THREE = await loadRealThree();
globalThis.THREE = THREE;
const F = await import('../www/nightmare/js/fog.js');
const { NIGHTMARE_CONFIG } = await import('../www/nightmare/js/config.js');
const { walkRules, WALK: W } = await import('../www/nightmare/js/walkground.js');
const { cabinOf } = await import('../www/nightmare/js/cabin.js');

const C = walkRules(NIGHTMARE_CONFIG);
const { FOG } = F;
const eye = { x: 30, y: 1.6, z: -20 };
const off = (d) => F.fogBetween(eye, { x: eye.x + d, y: 1.6, z: eye.z });

describe('how thick it is', () => {
    test('IT CLOSES ALTOGETHER, and there is nothing past it, however far', () => {
        expect(off(0.4)).toBe(0);
        for (let d = 1; d < FOG.far; d += 0.5) expect(off(d)).toBeGreaterThan(off(d - 0.5) - 1e-9);
        for (const d of [FOG.far, 20, 400]) expect(off(d)).toBe(1);
        // Whoever is near enough to matter is plain, and as far as the rules
        // call anybody seen there is a very little of them left.
        expect(off(3)).toBeLessThan(0.12);
        expect(off(W.sees)).toBeGreaterThan(0.95);
        expect(off(W.sees)).toBeLessThan(0.995);
        // (And a lantern is always farther than that from the last.)
        expect(W.sees).toBeLessThan(FOG.far);
    });

    test('there is none in the cabin, and it begins again outside of the door', () => {
        const cabin = cabinOf(C.camp.cabin);
        const from = { x: 0, y: 1.6, z: 2 };
        expect(F.fogBetween(from, { x: 0, y: 1, z: 5 }, cabin)).toBe(0);
        const out = { x: 0, y: 1.6, z: -8 };
        expect(F.fogBetween(from, out, cabin)).toBeLessThan(F.fogBetween(from, out, null));
        expect(F.fogBetween(from, out, cabin)).toBeGreaterThan(0.3);
    });

    test('IT COMES WITH THE WALK\'S OWN RULES, and the config by itself has none', () => {
        expect(NIGHTMARE_CONFIG.night.fog).toBe(undefined);
        expect(C.night.fog).toEqual(FOG);
    });
});

describe('what color it is', () => {
    const bright = (rgb) => rgb[0] * 0.21 + rgb[1] * 0.72 + rgb[2] * 0.07;

    test('GRAY ENOUGH FOR SOMEBODY TO BE A SHAPE ON, and dark enough to be night', () => {
        const lit = bright(F.fogColor(1, 0));
        expect(lit).toBeGreaterThan(0.1);
        expect(lit).toBeLessThan(0.2);
        // (A cold one.)
        const [r, , b] = F.fogColor(1, 0);
        expect(b).toBeGreaterThan(r);
    });

    test('IT IS PALE WHERE THE FLASHLIGHT POINTS, and darker overhead', () => {
        expect(F.fogShade(0, 1, 1)).toBeGreaterThan(F.fogShade(0, 0.8, 1) * 1.3);
        expect(F.fogShade(0, 1, 0)).toBe(F.fogShade(0, 0, 0));
        expect(F.fogShade(0, -1, 1)).toBe(F.fogShade(0, 0, 0));
        expect(F.fogShade(1, 0, 0)).toBeCloseTo(FOG.up, 6);
    });

    test('IT IS WHITE IN THE LIGHTNING, whatever the flashlight is doing', () => {
        for (const eyes of [0.1, 1]) {
            expect(bright(F.fogColor(eyes, 1))).toBeGreaterThan(0.65);
            F.fogColor(eyes, 1).forEach((c, i) => expect(c).toBeCloseTo(FOG.flash[i] / 255, 9));
        }
        // (And no more than white, however much of it there is.)
        expect(F.fogColor(1, 9)).toEqual(F.fogColor(1, 1));
    });

    test('IT GOES DARK WITH THE FLASHLIGHT, at once, and the eye finds a little of it again, slowly', () => {
        const eyes = F.createEyes();
        expect(F.stepEyes(eyes, 1, 10)).toBe(1);
        const first = F.stepEyes(eyes, 0, 10.03);
        expect(first).toBeLessThan(0.12);
        let was = first;
        for (let t = 10.1; t < 13.5; t += 0.1) { const now = F.stepEyes(eyes, 0, t); expect(now).toBeGreaterThanOrEqual(was); was = now; }
        expect(was).toBeCloseTo(FOG.dark.most, 6);
        // Back at once with the light, and as dark as ever when it goes again.
        expect(F.stepEyes(eyes, 1, 13.6)).toBe(1);
        expect(F.stepEyes(eyes, 0, 13.7)).toBeLessThan(0.12);
        // A tape is begun again somewhere in the dark: they are used to it.
        expect(F.stepEyes(eyes, 0, 4)).toBeCloseTo(FOG.dark.most, 6);
    });
});

describe('IN THE TEXT THREE.JS IS GIVEN', () => {
    const copy = () => ({ ShaderChunk: { ...THREE.ShaderChunk } });
    const changed = (a, b) => Object.keys(a).filter((name) => a[name] !== b[name]).sort();

    test('EVERY LINE IT WANTS IS IN THIS RELEASE, the once, and it goes in the once', () => {
        const three = copy();
        expect(F.patchFog(three)).toBe(true);
        expect(changed(THREE.ShaderChunk, three.ShaderChunk)).toEqual(['fog_fragment', 'fog_pars_fragment', 'fog_pars_vertex', 'fog_vertex', 'lights_fragment_begin', 'lights_pars_begin']);
        const once = { ...three.ShaderChunk };
        expect(F.patchFog(three)).toBe(true);
        expect(three.ShaderChunk).toEqual(once);
        // What is called is there to be called.
        const { fog_pars_fragment: pars, fog_fragment: fog, lights_pars_begin: lights, lights_fragment_begin: begin } = three.ShaderChunk;
        expect(pars).toContain('float indoors( vec3 from, vec3 to ) {');
        expect(fog).toContain('indoors( cameraPosition, cameraPosition + fogWay )');
        expect(lights).toContain('float throughDoor( vec3 at ) {');
        expect(lights).toContain('float openSky( vec3 at ) {');
        expect(begin).toContain('directLight.color *= throughDoor( ');
        expect(begin).toContain('directLight.color *= openSky( ');
        // (Graphics cards want a float to look like one.)
        expect(`${pars}${fog}`).not.toMatch(/undefined|NaN|Infinity/);
    });

    test('ALL OF IT OR NONE: one line reworded, whichever it is, and nothing is changed', () => {
        const three = copy();
        F.patchFog(three);
        for (const name of changed(THREE.ShaderChunk, three.ShaderChunk)) {
            const upgraded = copy();
            upgraded.ShaderChunk[name] = upgraded.ShaderChunk[name].replace(/[a-zA-Z]+/g, (word) => `${word}2`);
            const before = { ...upgraded.ShaderChunk };
            expect(`${name} ${F.patchFog(upgraded)}`).toBe(`${name} false`);
            expect(upgraded.ShaderChunk).toEqual(before);
        }
        expect([F.patchFog(null), F.patchFog({})]).toEqual([false, false]);
    });

    test('the numbers in it are the numbers here', () => {
        const three = copy();
        F.patchFog(three);
        const { fog_fragment: fog } = three.ShaderChunk;
        const [, near] = fog.match(/smoothstep\( ([\d.]+), fogFar/);
        const [, up] = fog.match(/mix\( 1\.0, ([\d.]+), smoothstep\( -0\.05, 0\.9/);
        const [, gain, tight] = fog.match(/\( 1\.0 \+ ([\d.]+) \* fogNear \* pow\( max\( 0\.0, - fogOn\.z \), ([\d.]+) \)/);
        expect([near, up, gain, tight].map(Number)).toEqual([FOG.near, FOG.up, FOG.beam.gain, FOG.beam.tight]);
    });

    test('what is ADDED to the picture gets none of its color, and is told so without losing what it had', () => {
        const drop = new THREE.LineBasicMaterial();
        expect(F.addsTo(drop)).toBe(drop);
        expect(drop.defines).toEqual({ FOG_ADDS: '' });
        expect(F.addsTo({ defines: { ONE: 1 } }).defines).toEqual({ ONE: 1, FOG_ADDS: '' });
        const three = copy();
        F.patchFog(three);
        expect(three.ShaderChunk.fog_fragment).toMatch(/#ifdef FOG_ADDS\s+gl_FragColor\.rgb -= fogColor \* fogShade \* fogFactor;\s+#endif/);
    });
});
