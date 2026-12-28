// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walktrees.js - only the trees that can be seen (2026-12-24). A phone cannot
 * draw the ones behind the visitor as well.
 *
 * They are four shapes drawn many times (woodsview.js), so there is nothing
 * for three.js to leave out: this puts the ones in view at the front of the
 * list and says how many. THE ONES IN THE BEAM COME FIRST OF ALL, because
 * only they can cast a shadow in it, and the shadow pass is given no more.
 */

/** How far a tree reaches from its trunk, in meters. */
const CROWN = 5.5;
const BEAM = { half: 0.36, crown: 4.5, far: 48 };
/** THE FOG IS AS FAR OFF AS ONE IS DRAWN: as far as that closes, and the trunk's
 *  own width. (Only the trunk: a crown nearer than that is mostly overhead, and
 *  in it.) */
const PAST = 1.2;

/** How far round to each side a view takes in, in radians, or PI when it is
 *  turned up or down so far that it may be anything. */
export function halfAround(aspect, fov, pitch) {
    const up = Math.tan(fov * Math.PI / 360);
    const flat = Math.cos(pitch) - up * Math.abs(Math.sin(pitch));
    return flat < 0.2 ? Math.PI : Math.atan(up * aspect / flat);
}

/** Whether something `reach` meters round a place is within `half` radians
 *  of the way `yaw` looks from `me`. */
export function within(at, me, yaw, half, reach) {
    const dx = at.x - me.x;
    const dz = at.z - me.z;
    if (half >= Math.PI / 2) return true;
    const ahead = Math.sin(yaw) * dx - Math.cos(yaw) * dz;
    const aside = Math.abs(Math.cos(yaw) * dx + Math.sin(yaw) * dz);
    if (ahead < -reach) return false;
    return aside * Math.cos(half) - ahead * Math.sin(half) < reach;
}

/**
 * The trees of `woodsView`, to be thinned out each frame in this `fog`. `update(me, view,
 * camera)` does it, and returns how many are drawn and how many of those are
 * in the beam. (`bearer` is whoever has the flashlight, `{ x, z, yaw }`, when
 * that is not the eye it is seen by.)
 */
export function createTreeCull(woodsView, fog) {
    const most = fog.far + PAST;
    const kinds = woodsView.trees.filter((mesh) => mesh.instanceMatrix && mesh.instanceMatrix.array).map((mesh) => {
        const kind = { mesh, trunks: mesh.userData.trunks, all: mesh.instanceMatrix.array.slice(), order: null, lit: 0, drawn: mesh.count, first: [], rest: [] };
        mesh.onBeforeShadow = () => { mesh.count = kind.lit; };
        mesh.onAfterShadow = () => { mesh.count = kind.drawn; };
        return kind;
    });
    function update(me, { yaw, pitch }, camera, bearer = null) {
        const lit = bearer || { x: me.x, z: me.z, yaw };
        const half = halfAround(camera.aspect || 1.6, camera.fov || 60, pitch);
        const sum = { drawn: 0, lit: 0 };
        for (const kind of kinds) {
            const { first, rest, trunks } = kind;
            first.length = rest.length = 0;
            for (let i = 0; i < trunks.length; i++) {
                const trunk = trunks[i];
                const dx = trunk.x - me.x;
                const dz = trunk.z - me.z;
                const off = Math.sqrt(dx * dx + dz * dz);
                if (off > most || !within(trunk, me, yaw, half, CROWN)) continue;
                const far = bearer ? Math.hypot(trunk.x - lit.x, trunk.z - lit.z) : off;
                (far < BEAM.far && within(trunk, lit, lit.yaw, BEAM.half, BEAM.crown) ? first : rest).push(i);
            }
            kind.lit = first.length;
            for (const one of rest) first.push(one);
            kind.drawn = first.length;
            kind.mesh.count = first.length;
            sum.drawn += first.length;
            sum.lit += kind.lit;
            // (The same ones in the same order are on the card already.)
            const was = kind.order;
            if (was && was.length === first.length && was.every((one, i) => one === first[i])) continue;
            kind.order = first.slice();
            const { array } = kind.mesh.instanceMatrix;
            first.forEach((from, to) => array.set(kind.all.subarray(from * 16, from * 16 + 16), to * 16));
            kind.mesh.instanceMatrix.needsUpdate = true;
        }
        return sum;
    }
    return { update };
}
