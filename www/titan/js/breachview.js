// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * breachview.js - breach.js's answers, drawn: the heaved-up slabs round
 * each pit a titan climbed out of, and the scorched pit.
 *
 * TWO DRAW CALLS FOR EVERY BREACH OF A RUN, made once. A run sends at most
 * `breach.most` titans, each takes the next slot when it breaks ground, and
 * the slabs come up with its climb and then stay until the next run.
 *
 * The slabs and the pit are lit and take the scene's fog, like the ground
 * they are made of.
 *
 * ON GROUND THAT IS NOT FLAT (the other fight's, on Corner Office's hill:
 * TASKS T9a, Steve's look at the opening): `breakGround` takes a `groundAt`,
 * each slab is set on the ground under it, and the pit lies at the ground
 * under its middle, tipped to the slope, so no side of it floats or sinks.
 * The airfield's breaches have none, and are where they always were. THE LIGHT THAT COMES UP OUT OF THE PIT is added light
 * in a small pool of its own, which looks after its own fading as every
 * glow here does.
 */

import { moundSpots, pitOf, pushedAt } from './breach.min.js';
import { lumpOf } from './landmarkview.min.js';
import { createBursts } from './effects.min.js';

/** The breaches in the scene. */
export function createBreachView(scene, config) {
    const B = config.breach;
    const M = B.mound;
    const group = new THREE.Group();
    group.name = 'breaches';

    const slabs = new THREE.InstancedMesh(
        lumpOf(M.seed, M.lump),
        new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, vertexColors: true }),
        B.most * M.count
    );
    slabs.name = 'breach-slabs';
    slabs.frustumCulled = false;

    // The pit: a dark round patch laid on the ground, a hair nearer than it.
    const scorch = new THREE.MeshLambertMaterial({ color: M.scorch, flatShading: true });
    scorch.polygonOffset = true;
    scorch.polygonOffsetFactor = -5;
    scorch.polygonOffsetUnits = -5;
    const pits = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 14), scorch, B.most);
    pits.name = 'breach-pits';
    pits.frustumCulled = false;
    group.add(slabs, pits);
    scene.add(group);
    const glow = createBursts(scene, config, { kinds: B.glow, size: B.glow.pool, name: 'breach-glow' });

    const matrix = new THREE.Matrix4();
    const gone = new THREE.Matrix4().makeScale(0, 0, 0);
    const position = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const upright = new THREE.Vector3(0, 1, 0);
    const normal = new THREE.Vector3();
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const scale = new THREE.Vector3();
    const tint = new THREE.Color();
    const lift = config.world.runway.lift;

    // Each breach of this run, by the titan's id.
    const open = new Map();
    let used = 0;

    function clear() {
        open.clear();
        used = 0;
        glow.clear();
        for (let i = 0; i < slabs.count; i++) slabs.setMatrixAt(i, gone);
        for (let i = 0; i < pits.count; i++) pits.setMatrixAt(i, gone);
        slabs.instanceMatrix.needsUpdate = true;
        pits.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < slabs.count; i++) slabs.setColorAt(i, tint.setRGB(0, 0, 0));
    clear();

    /** Draw one breach as it is `share` of the way through its climb. */
    function draw(breach, share) {
        if (share === breach.share) return;
        breach.share = share;
        breach.spots.forEach((spot, i) => {
            const up = pushedAt(share, spot.at, M);
            // It comes up out of the ground: sunk by what is not yet pushed.
            position.set(spot.x, breach.under[i] + spot.y - spot.height * (1 - up), spot.z);
            turn.setFromEuler(euler.set(spot.tilt * up, spot.turn, 0));
            scale.set(spot.width * up, spot.height * up, spot.depth * up);
            slabs.setMatrixAt(breach.slot * M.count + i, matrix.compose(position, turn, scale));
        });
        slabs.instanceMatrix.needsUpdate = true;
        const wide = breach.pit.radius * pushedAt(share, 0, M);
        position.set(breach.pit.x, breach.floor + lift, breach.pit.z);
        turn.copy(breach.tip);
        scale.set(wide, lift, wide);
        pits.setMatrixAt(breach.slot, matrix.compose(position, turn, scale));
        pits.instanceMatrix.needsUpdate = true;
    }

    /**
     * A titan breaks ground: `id` is the titan's, `spot` where (`{ x, z }`),
     * `height` how tall it is and `dir` the way its lane runs. The oldest
     * breach gives up its slot if a run ever sends more than the pool holds.
     * `groundAt(x, z)`, if given, is the ground's height there (else 0).
     */
    function breakGround(id, spot, height, dir, { groundAt = null } = {}) {
        if (open.has(id)) return;
        const slot = used % B.most;
        used += 1;
        for (const [other, breach] of open) if (breach.slot === slot) open.delete(other);
        const spots = moundSpots(spot, height, dir, M.seed + used * 131, M, config.world.runway.half);
        const pit = pitOf(spot, height, M);
        const ground = groundAt || (() => 0);
        // The slope under the pit, across its width each way.
        const r = pit.radius;
        const across = (ground(pit.x + r, pit.z) - ground(pit.x - r, pit.z)) / (2 * r);
        const along = (ground(pit.x, pit.z + r) - ground(pit.x, pit.z - r)) / (2 * r);
        const tip = new THREE.Quaternion().setFromUnitVectors(upright, normal.set(-across, 1, -along).normalize());
        const breach = {
            slot, spots, pit, share: null,
            // On a hill the pit sits a little higher still: the hill as
            // drawn is a coarse mesh, up to 0.2 m off the hill's own sum
            // inside an arena, and a disc seen nearly edge on from a
            // kilometer away must not fight it for the same depth.
            under: spots.map((one) => ground(one.x, one.z)), floor: ground(pit.x, pit.z) + (groundAt ? B.hill : 0), tip
        };
        spots.forEach((one, i) => slabs.setColorAt(slot * M.count + i, tint.set(one.paved ? M.paved : M.earth)));
        if (slabs.instanceColor) slabs.instanceColor.needsUpdate = true;
        open.set(id, breach);
        draw(breach, 0);
    }

    /** How far through its climb the titan with this id is, 0 to 1. */
    function grow(id, share) {
        const breach = open.get(id);
        if (breach) draw(breach, Math.max(0, Math.min(1, share)));
    }

    /** Light the pit at `spot`, for a titan `height` meters tall, on
     *  ground `ground` meters up. */
    function light(spot, height, ground = 0) {
        glow.burst([spot.x, ground + height * 0.08, spot.z], 'light');
    }

    return {
        group,
        slabs,
        pits,
        glow,
        breakGround,
        grow,
        light,
        /** Move the light on by a frame. */
        update(delta, eye) { glow.update(delta, eye); },
        clear,
        state: () => ({ open: open.size, used, lit: glow.active() })
    };
}
