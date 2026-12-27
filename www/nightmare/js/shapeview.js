// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * shapeview.js - whoever is out in the fog, drawn (2026-12-26). shapes.js says
 * who and where.
 *
 * EACH IS ONE DRAW, AND BLACK. No light is on it, whatever the flashlight does:
 * it is the outline of one of the three (walkfigures.js `outlineOf`) and the fog
 * in front of it. It walks as that one does (stride.js).
 *
 * THE FOG HAS MORE OF IT OR LESS (`uShown`). It is not made of glass for that,
 * which showed its arms through its sides: it is painted in as the very color of
 * the fog behind it, and there is nothing there.
 */

import { BONES } from './bones.min.js';
import { JOINTS, outlineOf } from './walkfigures.min.js';
import { SIZE, createStride } from './stride.min.js';
import { hang } from './strangerview.min.js';
import { shownFrom } from './shapes.min.js';

const SOLID = ['skin', 'cloth', 'hair'];

/** three.js's own plain shader, with the fog let have as much of it as it is to.
 *  (`shaded` is whether the fog is the walk's, fog.js, and is paler one way than
 *  another.) */
export function asShape(shader, shaded) {
    return shader
        .replace('void main() {', () => 'uniform float uShown;\nvoid main() {')
        .replace('#include <fog_fragment>', () => `#include <fog_fragment>
	#ifdef USE_FOG
		gl_FragColor.rgb = mix( fogColor${shaded ? ' * fogShade' : ''}, gl_FragColor.rgb, uShown );
	#endif`);
}

function paintOf(shown) {
    const paint = new THREE.MeshBasicMaterial({ color: 0x010102, side: THREE.DoubleSide });
    paint.onBeforeCompile = (shader) => {
        shader.uniforms.uShown = shown;
        shader.fragmentShader = asShape(shader.fragmentShader, String(THREE.ShaderChunk.fog_fragment).includes('fogShade'));
    };
    // (One shader for all of them.)
    paint.customProgramCacheKey = () => 'nightmare-shape';
    return paint;
}

function meshOf({ position, index, bone, share }, paint, skeleton) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(share, 4));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.SkinnedMesh(geometry, paint);
    hang(mesh, skeleton);
    return mesh;
}

/**
 * All of them. `add(piece)` is given what the walk's figures are made of as it
 * comes (walkmaker.js), `show(walk, t, { still, eye })` draws whoever there is, as
 * seen from `eye`, and `lead(walk, t)` has them walk and draws nothing. `speck` is a
 * thing too small to see, for its shader to be ready before anybody is.
 */
export function createShapesView(scene, { W }) {
    const group = new THREE.Group();
    group.name = 'shapes';
    scene.add(group);
    const slots = Object.fromEntries(Object.keys(JOINTS).map((who) => {
        const bones = BONES.map(() => new THREE.Bone());
        const shown = { value: 0 };
        return [who, { who, parts: {}, mesh: null, shown, paint: paintOf(shown), skeleton: new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), stride: createStride(who, JOINTS[who]) }];
    }));

    /** (Its body and the first of its heads, from far off, and it is whole.) */
    function add({ who, level, look, parts }) {
        const slot = slots[who];
        if (level !== 'far' || look > 0 || slot.mesh) return;
        slot.parts[look] = parts.filter(({ name }) => SOLID.includes(name));
        if (!slot.parts[-1] || !slot.parts[0]) return;
        slot.mesh = meshOf(outlineOf([...slot.parts[-1], ...slot.parts[0]]), slot.paint, slot.skeleton);
        slot.mesh.name = `shape-${who}`;
        slot.mesh.scale.setScalar(SIZE[who]);
        slot.mesh.visible = false;
        slot.parts = {};
        group.add(slot.mesh);
    }

    const stepped = (slot, one, t, still) => slot.stride.step(one, { t, still, long: W[slot.who].step || W[slot.who].stride });

    function show(walk, t, { still = false, eye = walk.me } = {}) {
        for (const slot of Object.values(slots)) {
            if (!slot.mesh) continue;
            const one = walk.shapes.list.find(({ who }) => who === slot.who);
            slot.shown.value = one ? one.part * shownFrom(one, eye, W.shapes) : 0;
            slot.mesh.visible = slot.shown.value > 0;
            if (!one) continue;
            const { x, z, yaw, pose } = stepped(slot, one, t, still);
            pose.forEach(({ r, t: at }, i) => slot.skeleton.bones[i].matrixWorld.set(r[0], r[1], r[2], at[0], r[3], r[4], r[5], at[1], r[6], r[7], r[8], at[2], 0, 0, 0, 1));
            slot.mesh.position.set(x, 0, z);
            slot.mesh.rotation.set(0, Math.PI - yaw, 0);
        }
    }
    function lead(walk, t) {
        for (const one of walk.shapes.list) stepped(slots[one.who], one, t, false);
    }
    const speck = meshOf({ position: new Float32Array(9), index: new Uint32Array([0, 1, 2]), bone: new Uint8Array(12), share: new Float32Array(12).fill(0.25) }, slots.her.paint, slots.her.skeleton);

    return { group, slots, add, show, lead, speck };
}
