// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * strangerview.js - the parts the three figures are made of (stranger.js), as
 * three.js meshes.
 *
 * Skin, eyes, teeth and hair take a highlight (three's standard material)
 * where everything else in these woods is dull, because wet is most of what
 * is wrong with them. A flashlight is a hand's width from the eye, so a
 * highlight comes straight back: it is what makes an eye look alive.
 */

/** How rough each of the things they are made of is: 0 is a mirror. */
export const FINISH = Object.freeze({
    skin: { roughness: 0.46 },
    eyes: { roughness: 0.12 },
    teeth: { roughness: 0.28 },
    cloth: { roughness: 0.82 },
    hair: { roughness: 0.36, double: true },
    // (The inside of a mouth, which nothing lights.)
    dark: { roughness: 1, unlit: true }
});

const skins = new Map();

/** What a part is drawn with: one material for each thing they are made of. */
function finishOf(name) {
    if (!skins.has(name)) {
        const { roughness, double, unlit } = FINISH[name];
        skins.set(name, unlit ? new THREE.MeshBasicMaterial({ color: 0x000000 }) : new THREE.MeshStandardMaterial({
            color: 0xffffff, vertexColors: true, roughness, metalness: 0, side: double ? THREE.DoubleSide : THREE.FrontSide, dithering: true
        }));
    }
    return skins.get(name);
}

/** About as much room as any of them takes up, however it is standing. (three
 *  would go over every corner of one to find out, and it moves.) */
const ROOM = { middle: 0.95, across: 1.5 };

/** Hang a mesh on a skeleton (bones.js). Its bones are in the figure's own space,
 *  and go where it goes. */
export function hang(mesh, skeleton) {
    mesh.bindMode = THREE.DetachedBindMode;
    mesh.bind(skeleton, new THREE.Matrix4());
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, ROOM.middle, 0.1), ROOM.across);
}

/** One of stranger.js's parts, as a mesh. (One with a `bone` for each corner is
 *  moved by a `skeleton`, bones.js.) */
export function meshOf(part, skeleton = null) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(part.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(part.normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(part.color, 3));
    geometry.setIndex(new THREE.BufferAttribute(part.index, 1));
    if (skeleton) {
        geometry.setAttribute('skinIndex', new THREE.BufferAttribute(part.bone, 4));
        geometry.setAttribute('skinWeight', new THREE.BufferAttribute(part.share, 4));
    }
    const mesh = skeleton ? new THREE.SkinnedMesh(geometry, finishOf(part.name)) : new THREE.Mesh(geometry, finishOf(part.name));
    if (skeleton) hang(mesh, skeleton);
    mesh.name = part.name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
}
