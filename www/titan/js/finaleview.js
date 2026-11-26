// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * finaleview.js - what only the endings draw (TASKS T9c): the convoy of
 * transports that got away, and the dust-colored wash over the frame. What
 * each is at a moment is finale.js's; this file only puts it on the screen.
 *
 * THE CONVOY IS THE BACKGROUND'S OWN TRANSPORT (ambientview.js, handed in
 * as `template`), its parts baked into one shape and drawn instanced: as
 * many transports as the longest run can fell, in one draw.
 *
 * THE WASH is a page element over the canvas and under the HUD and the
 * cards (`#dust-wash`, holding the tall sheet `#dust-wash-sheet` whose top
 * fades out): its opacity is how much of the frame it covers, and the
 * sheet is moved up by a transform, so the end card arrives over it and
 * nothing is laid out again. Decoration: hidden from a screen reader.
 */

/** The transport's parts, baked into one shape in the transport's own
 *  frame (its scale left to each instance). */
function bake(template) {
    const positions = [];
    const normals = [];
    template.updateMatrix();
    for (const child of template.children || []) {
        if (!child.isMesh || !child.geometry) continue;
        child.updateMatrix();
        const flat = child.geometry.clone().applyMatrix4(child.matrix);
        const shape = flat.index ? flat.toNonIndexed() : flat;
        if (!shape.attributes || !shape.attributes.position) continue;
        const position = shape.getAttribute('position');
        const normal = shape.getAttribute('normal');
        const count = Number(position && position.count) || 0;
        for (let i = 0; i < count; i++) {
            positions.push(position.getX(i), position.getY(i), position.getZ(i));
            if (normal) normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
    if (normals.length === positions.length) geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normals), 3));
    else geometry.computeVertexNormals();
    return geometry;
}

/**
 * The endings' own things. `template` is the background's transport (a
 * group of meshes), `wash` and `sheet` the page's wash and the sheet in it
 * (either may be missing: nothing is drawn of it).
 *
 *   sync(convoy)          the transports in the air, finale.js convoyAt
 *   washTo(wash, color)   finale.js washAt's `{ opacity, rise }`, and
 *                         washColor's [r, g, b]
 *   reset()               nothing of either shown
 */
export function createFinaleView(scene, config, { template, wash = null, sheet = null } = {}) {
    const most = Math.max(1, ...Object.values(config.waves).filter(Array.isArray).map((list) => list.length - 1));
    const sample = (template.children || []).find((child) => child.isMesh);
    const convoy = new THREE.InstancedMesh(bake(template), sample ? sample.material : new THREE.MeshLambertMaterial(), most);
    convoy.name = 'finale-convoy';
    convoy.count = 0;
    convoy.visible = false;
    // Its instances are kilometers apart, and its own bounds are one
    // transport's at the origin.
    convoy.frustumCulled = false;
    scene.add(convoy);
    const scale = template.scale && Number.isFinite(template.scale.x) ? template.scale.x : 1;
    const dummy = new THREE.Object3D();
    dummy.rotation.order = 'YXZ';

    let shown = 0;
    let washed = { opacity: 0, rise: 0 };

    function sync(list = []) {
        const count = Math.min(most, list.length);
        for (let i = 0; i < count; i++) {
            const craft = list[i];
            dummy.position.set(craft.point[0], craft.point[1], craft.point[2]);
            dummy.rotation.set(-craft.climb, craft.heading, 0);
            dummy.scale.set(scale, scale, scale);
            dummy.updateMatrix();
            convoy.setMatrixAt(i, dummy.matrix);
        }
        convoy.count = count;
        convoy.visible = count > 0;
        if (count) convoy.instanceMatrix.needsUpdate = true;
        shown = count;
    }

    function washTo(state, color = null) {
        washed = { opacity: state.opacity, rise: state.rise };
        if (!wash) return;
        const on = state.opacity > 0.001;
        wash.classList.toggle('visible', on);
        if (!on) return;
        wash.style.opacity = state.opacity.toFixed(3);
        if (color) {
            const [r, g, b] = color.map((v) => Math.round(v * 255));
            wash.style.setProperty('--wash', `rgb(${r}, ${g}, ${b})`);
        }
        if (sheet) sheet.style.transform = `translateY(${((1 - state.rise) * 100).toFixed(2)}%)`;
    }

    function reset() {
        sync([]);
        washTo({ opacity: 0, rise: 0 });
    }

    return {
        convoy,
        sync,
        washTo,
        reset,
        state: () => ({ convoy: shown, wash: { ...washed } })
    };
}
