// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * friendview.js - friendly fire, as it is seen (Steve, 2026-11-27): the
 * marks the visitor's rounds leave on the wheel, the control tower and the
 * warship, the fires enough of them start, the wheel's lamps put out, the
 * tower's glass knocked out of its cab, and a struck helicopter's flares.
 * (The helicopter's breaking off is drawn where it flies, lineview.js.)
 *
 * NONE OF THIS DECIDES ANYTHING. The rules (friends.js, sim.js) say what was
 * struck, where, along which line, and how worn it is; this draws it.
 *
 * A MARK IS LAID ON THE VERY SURFACE THAT WAS STRUCK. The rules meet a
 * friend as a few plain shapes; this casts the round's own line (from the
 * gun, along `dir`) at what is drawn, and lays a scorch flat on what it
 * meets, kept in THAT MESH'S OWN FRAME: so a mark on the wheel's ring goes
 * round with it, and one on the warship rides the swell, and one on a
 * turret turns with the turret. A round the drawn thing let through (the
 * gap between two gondolas) leaves no mark.
 *
 * A SCORCH TAKES LIGHT AWAY (three's subtractive blending, as the smoke's
 * pool does), so it darkens whatever it lies on, pale steel or dark glass.
 * A FIRE is flames and smoke put out on the run clock, as a burning jet's
 * are (hazardview.js), in pools of its own, and burns for the rest of the
 * run. Under calmer effects the flames are fewer, and glass and flares are
 * thinned with everything else thrown (the caller's `share`).
 */

import { createBursts, glowTexture } from './effects.min.js';
import { dueBy, hashOf } from './hazardview.min.js';
import { flaresOf, glassOf } from './motes.min.js';

/**
 * The view. `targets` is what is drawn of each friend that can be marked:
 * `{ wheel, ring, lamps, tower, warship, tanks }` (Object3Ds, any of them
 * null, and `tanks` a list, by each tank's number),
 * the wheel's `ring` being what turns and `lamps` its lit lamps (a Points).
 * `throwUp(list)` hands motes to the page's pool. `eye` is where every
 * round's line starts, `[x, y, z]` or `{ x, y, z }`. `mobile` thins the
 * fires. `update(delta, eye)` takes the eye as the burst pools do, `{ x,
 * y, z }`.
 */
export function createFriendView(scene, config, { targets = {}, throwUp = () => {}, eye = [0, config.seat.eyeHeight, 0], mobile = false } = {}) {
    // The eye as [x, y, z], however it was handed (main.js keeps it as an
    // object).
    const origin = Array.isArray(eye) ? eye : [eye.x, eye.y, eye.z];
    const V = config.friendView;
    const F = config.friendly;
    const look = config.hazardView;
    const glow = createBursts(scene, config, { kinds: look.glow, size: 48, name: 'friend-glow' });
    const dark = createBursts(scene, config, { kinds: look.dark, size: 120, name: 'friend-smoke', dark: true });
    const thin = mobile ? 1 / look.mobile : 1;

    // ---- The scorches: one instanced mesh, each laid in its own mesh's frame.
    const S = V.scorch;
    // Its color is the share of each light it takes at its heart (`take`).
    const material = new THREE.MeshBasicMaterial({
        map: glowTexture(), transparent: true, blending: THREE.SubtractiveBlending,
        premultipliedAlpha: true, depthWrite: false, fog: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    material.color.setRGB(S.take, S.take, S.take);
    material.userData.selfFog = true;
    const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, S.pool);
    marks.name = 'friend-scorches';
    marks.frustumCulled = false;
    marks.count = 0;
    marks.renderOrder = 2;
    scene.add(marks);
    // Each: `{ object, local, normal, size }`, oldest first.
    let scorches = [];
    let next = 0;

    // ---- The fires: `{ id, object, local, from, flames, puffs }`.
    let fires = [];

    // ---- The wheel's lamps: put out by swapping each with the last one
    // still lit and drawing one fewer, so drawing them all again for a new
    // run lights every one (in another order, which no eye can tell).
    const lamps = targets.lamps || null;
    const lampPositions = lamps ? lamps.geometry.getAttribute('position') : null;
    let lit = lampPositions ? lampPositions.count : 0;
    let lampsOut = 0;

    const raycaster = new THREE.Raycaster();
    const from = new THREE.Vector3();
    const way = new THREE.Vector3();
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const m = new THREE.Matrix4();
    const turnOf = new THREE.Matrix3();
    const z = new THREE.Vector3(0, 0, 1);
    let shown = { marks: 0, fires: 0, glass: 0, flares: 0, missed: 0 };

    /** What is drawn of a friend, to cast at. */
    function drawnOf(id) {
        if (id === 'wheel') return targets.wheel || null;
        if (id === 'tower') return targets.tower || null;
        if (id === 'warship') return targets.warship || null;
        if (id.startsWith('tank-')) return (targets.tanks || [])[Number(id.slice(5))] || null;
        return null;
    }

    /** Where the round's line meets what is drawn of `id`: `{ object,
     *  point, normal }` in the world, or null. */
    function meet(id, dir, point) {
        const drawn = drawnOf(id);
        if (!drawn || !dir) return null;
        drawn.updateMatrixWorld(true);
        from.set(origin[0], origin[1], origin[2]);
        way.set(dir[0], dir[1], dir[2]).normalize();
        raycaster.set(from, way);
        raycaster.near = 0;
        raycaster.far = Math.hypot(point[0] - origin[0], point[1] - origin[1], point[2] - origin[2]) + 40;
        const hit = raycaster.intersectObject(drawn, true).find((one) => one.object.visible !== false && one.object.isMesh);
        if (!hit) return null;
        // The face's way out, in the world: the mesh's own, turned as the
        // mesh is (an instance's own turn is left out: near enough for a
        // gondola), and facing back along the line if it is the far side.
        const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : way.clone().negate();
        if (normal.dot(way) > 0) normal.negate();
        return { object: hit.object, point: hit.point.clone(), normal };
    }

    /** Lay a scorch `size` across at a world `point` facing `normal`, on
     *  `object`, in its frame. */
    function scorch(object, point, normal, size) {
        const local = object.worldToLocal(point.clone());
        const inverse = new THREE.Matrix3().getNormalMatrix(new THREE.Matrix4().copy(object.matrixWorld).invert());
        const facing = normal.clone().applyMatrix3(inverse).normalize();
        const one = { object, local, normal: facing, size };
        if (scorches.length < S.pool) scorches.push(one);
        else {
            scorches[next] = one;
            next = (next + 1) % S.pool;
        }
        shown.marks += 1;
        return one;
    }

    /** Put out the wheel's lamps within reach of a world `point`. */
    function lampsNear(point) {
        if (!lamps || !lampPositions) return;
        lamps.updateMatrixWorld(true);
        const local = lamps.worldToLocal(point.clone());
        const reach = V.lamps.reach;
        const a = lampPositions.array;
        for (let i = 0; i < lit;) {
            const dx = a[i * 3] - local.x;
            const dy = a[i * 3 + 1] - local.y;
            const dz = a[i * 3 + 2] - local.z;
            if (dx * dx + dy * dy + dz * dz > reach * reach) {
                i += 1;
                continue;
            }
            lit -= 1;
            lampsOut += 1;
            for (let k = 0; k < 3; k++) {
                const kept = a[i * 3 + k];
                a[i * 3 + k] = a[lit * 3 + k];
                a[lit * 3 + k] = kept;
            }
        }
        lampPositions.needsUpdate = true;
        lamps.geometry.setDrawRange(0, lit);
    }

    /**
     * What the rules said was struck (sim.js `friendly`): `{ id, kind, part,
     * point, dir, weapon, stages, evade }`. `time` is the run clock, `share`
     * how much of what is thrown to show (a phone's, calmer effects'), and
     * `seed` a number for this one.
     */
    function struck(event, { time = 0, share = 1, seed = 1 } = {}) {
        const rocket = event.weapon === 'rockets';
        if (event.kind === 'heli') {
            if (event.evade) {
                const side = Math.sign(event.point[0]) || 1;
                const list = flaresOf(event.point, side, seed, config.motes.flares, share);
                shown.flares += list.length;
                throwUp(list);
            }
            return null;
        }
        const met = meet(event.id, event.dir, event.point);
        if (!met) {
            shown.missed += 1;
            return null;
        }
        const mark = scorch(met.object, met.point, met.normal, rocket ? S.rocket : S.round);
        // A rocket starts a fire where it lands, and so does a round that
        // takes it past a stage of its wear, up to so many on each.
        const burning = fires.filter((fire) => fire.id === event.id).length;
        if ((rocket || event.stages > 0) && burning < F.fires) {
            fires.push({ id: event.id, object: met.object, local: mark.local.clone(), from: time, flames: 0, puffs: 0, n: fires.length + 1 });
            shown.fires += 1;
        }
        if (event.id === 'wheel' && event.part === 'ring') lampsNear(met.point);
        if (event.id === 'tower' && event.part === 'cab') {
            const out = [-event.dir[0], 0, -event.dir[2]];
            const len = Math.hypot(out[0], out[2]) || 1;
            const list = glassOf([met.point.x, met.point.y, met.point.z], [out[0] / len, 0, out[2] / len], seed, V.glass, share * (rocket ? 2 : 1));
            shown.glass += list.length;
            throwUp(list);
        }
        return { point: [met.point.x, met.point.y, met.point.z] };
    }

    /** This frame's flames and smoke, on the run clock `time`. */
    function sync(time, { calm = false } = {}) {
        for (const fire of fires) {
            fire.object.updateMatrixWorld();
            const age = time - fire.from;
            const flames = dueBy(age, look.burning.flicker * thin * (calm ? 2 : 1));
            for (; fire.flames < flames; fire.flames++) {
                v.copy(fire.local);
                fire.object.localToWorld(v);
                const spread = V.fire.spread;
                glow.burst([v.x + (hashOf(fire.n, fire.flames) - 0.5) * spread, v.y + hashOf(fire.flames, fire.n) * spread * 0.6, v.z + (hashOf(fire.flames + 7, fire.n) - 0.5) * spread], 'flame');
            }
            const puffs = dueBy(age, V.fire.smoke * thin);
            for (; fire.puffs < puffs; fire.puffs++) {
                v.copy(fire.local);
                fire.object.localToWorld(v);
                dark.burst([v.x, v.y + 2, v.z], 'smoke');
            }
        }
    }

    /** Each scorch where its mesh now is (laid in the world, so a mesh
     *  stretched to its size does not stretch its marks), and the fires'
     *  pools moved on. */
    function update(delta, eyeAt) {
        marks.count = scorches.length;
        scorches.forEach((one, i) => {
            const object = one.object;
            v.copy(one.local);
            object.localToWorld(v);
            n.copy(one.normal).applyMatrix3(turnOf.getNormalMatrix(object.matrixWorld)).normalize();
            v.addScaledVector(n, S.lift);
            q.setFromUnitVectors(z, n);
            marks.setMatrixAt(i, m.compose(v, q, s.setScalar(one.size)));
        });
        if (scorches.length) marks.instanceMatrix.needsUpdate = true;
        glow.update(delta, eyeAt);
        dark.update(delta, eyeAt);
    }

    /** Everything as it was, for a new run: no marks, no fires, every lamp
     *  lit. */
    function clear() {
        scorches = [];
        next = 0;
        fires = [];
        marks.count = 0;
        glow.clear();
        dark.clear();
        if (lampPositions) {
            lit = lampPositions.count;
            lamps.geometry.setDrawRange(0, Infinity);
        }
        lampsOut = 0;
        shown = { marks: 0, fires: 0, glass: 0, flares: 0, missed: 0 };
    }

    return {
        marks, glow, dark, struck, sync, update, clear,
        /** For the tests and `?stats`. */
        state: () => ({ scorches: scorches.length, fires: fires.length, lampsOut, lit, ...shown })
    };
}
