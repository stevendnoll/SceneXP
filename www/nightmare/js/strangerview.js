// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * strangerview.js - the three nearly human figures, drawn, and the small
 * panel that goes between them (2026-12-24). See stranger.js for what they
 * are and why.
 *
 * NEVER FETCHED BY A VISITOR. main.js loads this with import(), and only on
 * a local address that asks for it (`?figure=1`, `2` or `3`, qa.js), so the
 * build leaves it out of the page's preload list.
 *
 * Skin, eyes, teeth and hair take a highlight (three's standard material)
 * where everything else in these woods is dull, because wet is most of what
 * is wrong with them. A flashlight is a hand's width from the eye, so a
 * highlight comes straight back: it is what makes an eye look alive.
 */

import { strangerOf, KINDS, NAMES } from './stranger.min.js';
import { beamOnto } from './finale.min.js';

export { NAMES };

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

/** How far off each look is, in meters, and what it is called. The nearest
 *  is with the flashlight at about an eighth of its strength, or pale skin
 *  half a meter from it is plain white. */
export const LOOKS = Object.freeze([
    { name: 'far', label: 'Far', range: 9.5, dim: 1 },
    { name: 'close', label: 'Close', range: 3, dim: 0.5 },
    { name: 'face', label: 'Face to face', range: 0.48, dim: 0.13 }
]);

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

/**
 * The three of them in the scene, one at a time. `show(kind, look)` stands
 * one on `bearing` (radians, as the woods count them) and returns the view
 * that is on it: `{ yaw, pitch, dim, sway }`. Each is made the first time it is
 * asked for.
 */
export function createStrangerView(scene, config, { bearing = 0, fine } = {}) {
    const group = new THREE.Group();
    group.name = 'stranger';
    scene.add(group);
    const made = new Map();
    const figureOf = (kind) => {
        if (!made.has(kind)) {
            const { parts, face, triangles } = strangerOf(kind, fine ? { fine } : {});
            const figure = new THREE.Group();
            for (const part of parts) figure.add(meshOf(part));
            made.set(kind, { figure, face, triangles });
            group.add(figure);
        }
        return made.get(kind);
    };

    function show(kind, look) {
        const { figure, face } = figureOf(kind);
        for (const other of made.values()) other.figure.visible = other.figure === figure;
        const { range, dim, name } = LOOKS.find((one) => one.name === look) || LOOKS[0];
        const eye = config.seat.eyeHeight;
        const [fx, fy, fz] = face;
        // Face to face it has bent down to somebody sitting: it is stood as
        // much lower as puts its face a little over theirs. (Its feet are
        // under the ground, where no light is.)
        const near = name === 'face';
        const lift = near ? eye + 0.035 - fy : 0;
        const out = range + (near ? fz : 0);
        // To one side by as much as its face is off the middle of it.
        const round = near ? -Math.atan2(fx, range) : 0;
        figure.position.set(Math.sin(bearing + round) * out, lift, -Math.cos(bearing + round) * out);
        figure.rotation.set(0, Math.atan2(-Math.sin(bearing + round), Math.cos(bearing + round)), 0);
        // (Wherever its face is: they are not all of one height.)
        const aim = near ? 0.035 : fy - eye - (name === 'close' ? 0.17 : 0.4);
        // (The flashlight is in a hand, beside and below the eye, so on a
        // thing this near it is leaned over onto it, as the face's is.)
        return { yaw: bearing, pitch: Math.atan2(aim, range), dim, sway: name === 'far' ? null : beamOnto(Math.hypot(range, aim), config) };
    }

    return { group, show, face: (kind) => figureOf(kind).face, triangles: (kind) => figureOf(kind).triangles };
}

/**
 * The panel: which of them, and from how far. `onPick(kind, look)` is told
 * of every press. The same keys as the numbers on it work too, and the
 * space bar brings the one that is there a look nearer.
 */
export function installStrangerPanel({ doc, kind, look = 'far', onPick }) {
    const now = { kind, look };
    const panel = doc.createElement('div');
    panel.id = 'stranger-panel';
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', 'Figure versions');
    Object.assign(panel.style, {
        position: 'fixed', left: '12px', top: '12px', zIndex: '60', padding: '10px 12px', borderRadius: '4px',
        background: 'rgba(8, 9, 12, 0.72)', color: '#d9d2c4', font: '14px/1.4 system-ui, sans-serif'
    });
    const buttons = [];
    const paint = () => buttons.forEach(({ b, on }) => {
        const chosen = on();
        b.setAttribute('aria-pressed', chosen ? 'true' : 'false');
        b.style.background = chosen ? 'rgba(232, 163, 92, 0.85)' : 'rgba(255, 255, 255, 0.12)';
        b.style.color = chosen ? '#1b1006' : 'inherit';
    });
    const pick = (next) => {
        Object.assign(now, next);
        paint();
        onPick(now.kind, now.look);
    };
    const row = (options) => {
        const line = doc.createElement('div');
        Object.assign(line.style, { display: 'flex', flexWrap: 'wrap', gap: '6px', margin: '3px 0' });
        for (const { label, next, on } of options) {
            const b = doc.createElement('button');
            b.type = 'button';
            b.textContent = label;
            Object.assign(b.style, {
                font: 'inherit', border: '1px solid rgba(255, 255, 255, 0.3)', borderRadius: '3px', padding: '6px 9px', cursor: 'pointer'
            });
            b.addEventListener('click', () => { pick(next); b.blur(); });
            buttons.push({ b, on });
            line.appendChild(b);
        }
        panel.appendChild(line);
    };
    row(NAMES.map((name, i) => ({ label: `${i + 1}. ${KINDS[name].name}`, next: { kind: name }, on: () => now.kind === name })));
    row(LOOKS.map((one) => ({ label: one.label, next: { look: one.name }, on: () => now.look === one.name })));
    doc.addEventListener('keydown', (event) => {
        if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code || '');
        if (digit && NAMES[digit[1] - 1]) pick({ kind: NAMES[digit[1] - 1] });
        else if (event.code === 'Space') {
            event.preventDefault();
            pick({ look: LOOKS[(LOOKS.findIndex((one) => one.name === now.look) + 1) % LOOKS.length].name });
        }
    });
    paint();
    doc.body.appendChild(panel);
    return panel;
}
