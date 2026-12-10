// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * moteview.js - motes.js's answers, drawn: one pool of soft round squares
 * for spray and dust, one of tumbling lumps for clods and pieces of stone,
 * and one of embers.
 *
 * THREE DRAW CALLS FOR ALL OF IT, and nothing is made after the pools are.
 * Whatever throws something into the air (a splash, a footfall, a titan
 * coming out of the ground, a boulder shot down) hands this a list of motes
 * and forgets them.
 *
 * A SOFT MOTE IS NOT A GLOW. The sparks and the tracers are added light,
 * which fades to black and hardly shows against this pale sky (T3's
 * lesson). Spray is white and dust is brown, so these are ordinary lit,
 * see-through things: a soft round edge from the same small texture, used
 * as how solid each pixel is. They are LIT, so spray goes gray in the storm
 * with everything else, and they take the scene's fog like anything solid.
 * AN EMBER IS (motes.js `hot`): the third pool is added light, unlit, the
 * same soft square, and it looks after its own fog as the sparks do.
 * A mote fades by shrinking (motes.js), which is why nothing here has to be
 * sorted by depth.
 *
 * THE POOL IS A RING. When it is full the oldest gives way, which a pool
 * sized for the busiest moment hardly ever asks of it. `emit` is told what
 * time it is, on whatever clock the caller keeps, and `update` is told the
 * same clock, so a pause holds every drop where it is.
 */

import { moteAt } from './motes.min.js';
import { glowTexture, billboardMatrix } from './effects.min.js';
import { lumpOf } from './landmarkview.min.js';

/** The motes in the scene. */
export function createMoteView(scene, config, { mobile = false } = {}) {
    const M = config.motes;
    const softSize = mobile ? M.pool.mobile.soft : M.pool.soft;
    const solidSize = mobile ? M.pool.mobile.solid : M.pool.solid;
    const hotSize = mobile ? M.pool.mobile.hot : M.pool.hot;

    const softMaterial = new THREE.MeshLambertMaterial({
        color: 0xffffff, alphaMap: glowTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide
    });
    const soft = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), softMaterial, softSize);
    soft.name = 'motes';
    soft.frustumCulled = false;
    // Over the solid world, and under the lights.
    soft.renderOrder = 998;

    const solidMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, vertexColors: true });
    const solid = new THREE.InstancedMesh(lumpOf(M.lump.seed, M.lump), solidMaterial, solidSize);
    solid.name = 'mote-lumps';
    solid.frustumCulled = false;

    const hotMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    hotMaterial.userData.selfFog = true;
    const hot = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), hotMaterial, hotSize);
    hot.name = 'mote-embers';
    hot.frustumCulled = false;
    // Over the dust, as the other lights are.
    hot.renderOrder = 1001;

    const matrix = new THREE.Matrix4();
    const gone = new THREE.Matrix4().makeScale(0, 0, 0);
    const tint = new THREE.Color();
    const position = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const axis = new THREE.Vector3();

    const pools = {
        soft: { mesh: soft, size: softSize, list: [], next: 0 },
        solid: { mesh: solid, size: solidSize, list: [], next: 0 },
        hot: { mesh: hot, size: hotSize, list: [], next: 0 }
    };
    for (const pool of Object.values(pools)) {
        for (let i = 0; i < pool.size; i++) {
            pool.list.push({ live: false, shown: false, born: 0, mote: null });
            pool.mesh.setMatrixAt(i, gone);
            // A color from the start, so the first mote does not recompile.
            pool.mesh.setColorAt(i, tint.setRGB(0, 0, 0));
        }
        pool.mesh.instanceMatrix.needsUpdate = true;
        scene.add(pool.mesh);
    }
    let emitted = 0;

    /** Throw a list of motes (motes.js) into the air at `time`. */
    function emit(motes, time) {
        for (const mote of motes) {
            const pool = mote.solid ? pools.solid : (mote.hot ? pools.hot : pools.soft);
            if (!pool.size) continue;
            const index = pool.next;
            pool.next = (pool.next + 1) % pool.size;
            const slot = pool.list[index];
            slot.live = true;
            slot.born = time;
            slot.mote = mote;
            pool.mesh.setColorAt(index, tint.set(mote.color === undefined ? 0xffffff : mote.color));
            emitted += 1;
        }
        for (const pool of Object.values(pools)) if (pool.mesh.instanceColor) pool.mesh.instanceColor.needsUpdate = true;
    }

    /** Move every mote to where it is at `time`. `wind` is 0 to 1. */
    function update(time, eye, wind = 0) {
        const from = [eye.x, eye.y, eye.z];
        for (const pool of Object.values(pools)) {
            let wrote = false;
            for (let i = 0; i < pool.size; i++) {
                const slot = pool.list[i];
                if (!slot.live) continue;
                const now = moteAt(slot.mote, time - slot.born, wind);
                if (!now || !(now.size > 0)) {
                    // Not yet begun is not over: a mote thrown at a time
                    // the clock has not reached waits for it.
                    if (time < slot.born) continue;
                    if (!now) slot.live = false;
                    if (slot.shown) {
                        pool.mesh.setMatrixAt(i, gone);
                        slot.shown = false;
                        wrote = true;
                    }
                    continue;
                }
                if (pool === pools.solid) {
                    position.set(now.point[0], now.point[1], now.point[2]);
                    // Each tumbles about an axis of its own.
                    axis.set(Math.sin(i * 1.7), Math.cos(i * 2.3), Math.sin(i * 0.9 + 1)).normalize();
                    turn.setFromAxisAngle(axis, now.turn);
                    const shape = slot.mote.shape || [1, 1, 1];
                    scale.set(now.size * shape[0], now.size * shape[1], now.size * shape[2]);
                    pool.mesh.setMatrixAt(i, matrix.compose(position, turn, scale));
                } else {
                    const numbers = billboardMatrix(now.point, from, now.size);
                    if (!numbers) continue;
                    pool.mesh.setMatrixAt(i, matrix.fromArray(numbers));
                }
                slot.shown = true;
                wrote = true;
            }
            if (wrote) pool.mesh.instanceMatrix.needsUpdate = true;
        }
    }

    /** Take everything out of the air, for a new run. */
    function clear() {
        for (const pool of Object.values(pools)) {
            for (let i = 0; i < pool.size; i++) {
                pool.list[i].live = false;
                pool.list[i].shown = false;
                pool.mesh.setMatrixAt(i, gone);
            }
            pool.next = 0;
            pool.mesh.instanceMatrix.needsUpdate = true;
        }
    }

    const live = (pool) => pool.list.filter((slot) => slot.live).length;

    return {
        soft,
        solid,
        hot,
        emit,
        update,
        clear,
        /** How much a recipe is thinned here: a phone draws fewer. */
        share: mobile ? M.pool.mobile.share : 1,
        state: () => ({ soft: live(pools.soft), solid: live(pools.solid), hot: live(pools.hot), emitted }),
        sizes: { soft: softSize, solid: solidSize, hot: hotSize }
    };
}
