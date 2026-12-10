// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * armorview.js - the tanks on the flanks, drawn (armor.js says where, which
 * titan each is on, and when it fires).
 *
 * EACH TANK is a hull and tracks, a turret that turns on its ring, and a
 * gun that is raised and kicks: plain lit parts like the landmarks', taking
 * the fog, drawn `armor.scale` times life. A SHOT is a muzzle flash and a
 * spark where it strikes (added light, from a pool of their own), a puff of
 * dust kicked up at the muzzle (taken away from the frame, as smoke is), a
 * tracer, the gun kicking back and running out, and the hull rocking.
 *
 * UNDER CALMER EFFECTS no muzzle flashes and no sparks: it still fires,
 * kicks and raises dust, and is heard. No flash comes within `flash.gap`
 * of the last one of any tank's (line.js flashDue).
 *
 * FOR THE SOUND (main.js `takeHeard`): each shot, from its muzzle, heard as
 * the howitzers are.
 */

import { hullParts, turretParts, ringHeight, tankAt, targetOf, layOf, traverse, muzzleOf, rockOf, wrap } from './armor.min.js';
import { firePlan, shotsBy, recoilOf, flashDue } from './line.min.js';
import { createTracers, createBursts } from './effects.min.js';
import { solidOf, partMaterial } from './landmarkview.min.js';

/**
 * The tanks in the scene. `sync({ time, clock, delta, titans, strength,
 * calm })`: `time` is the run's clock (what they fire by), `clock` the
 * setting's (where they are), `delta` the seconds since the last frame,
 * `titans` what the rules say of each one out (main.js `watched`), and
 * `strength` the background's, 0 to 1 (none fire at none). `reset()` is a
 * new run: they stay where they are.
 */
export function createArmorView(scene, config) {
    const A = config.armor;
    const eye = { x: 0, y: config.seat.eyeHeight, z: 0 };
    const group = new THREE.Group();
    group.name = 'armor';
    const material = partMaterial();
    const hullShape = solidOf(hullParts(A), A.color);
    const turretShape = solidOf(turretParts(A), A.color);
    const barrelShape = new THREE.BoxGeometry(A.barrel[0], A.barrel[0], A.barrel[1]);
    const steel = new THREE.MeshLambertMaterial({ color: A.dark, flatShading: true });

    const tanks = A.tanks.map((tank, index) => {
        const body = new THREE.Group();
        body.name = 'tank';
        body.rotation.order = 'YXZ';
        body.scale.setScalar(A.scale);
        const hull = new THREE.Mesh(hullShape, material);
        hull.name = 'tank-hull';
        const turret = new THREE.Group();
        turret.name = 'tank-turret';
        turret.position.y = ringHeight(A);
        const housing = new THREE.Mesh(turretShape, material);
        housing.name = 'tank-turret-housing';
        // The gun: a pivot at the turret's face, the barrel out along +z.
        const gun = new THREE.Group();
        gun.position.set(0, A.turret[1] * 0.45, A.turret[2] * 0.38);
        const barrel = new THREE.Mesh(barrelShape, steel);
        barrel.name = 'tank-barrel';
        barrel.position.z = A.barrel[1] / 2;
        gun.add(barrel);
        turret.add(housing, gun);
        body.add(hull, turret);
        group.add(body);
        return { tank, index, body, turret, gun, barrel, bearing: 0, pitch: 0, fired: 0, shotAt: -Infinity, target: null };
    });
    const plan = firePlan(A.tanks, A);

    const tracers = createTracers(scene, { ...config, tracers: A.tracer });
    tracers.mesh.name = 'armor-tracers';
    const light = createBursts(scene, config, { kinds: { flash: A.flash, hit: A.hit }, size: 16, name: 'armor-flashes' });
    const dust = createBursts(scene, config, { kinds: { dust: A.dust }, size: 12, name: 'armor-dust', dark: true });
    scene.add(group);

    let pending = [];
    let heard = [];
    let flashedAt = -Infinity;
    let shots = 0;
    let flashed = 0;

    function sync({ time, clock, delta = 0, titans = [], strength = 0, calm = false }) {
        for (const one of tanks) {
            const at = tankAt(one.tank, clock, A);
            one.body.position.set(at.x, 0, at.z);
            one.body.rotation.y = at.heading;
            const target = strength > 0 ? targetOf(at, titans, A) : null;
            one.target = target ? target.id : null;
            // Its gun on the titan, or down the field (bearing 0) with none.
            const lay = target ? layOf([at.x, ringHeight(A) * A.scale, at.z], target.chest, A) : { bearing: 0, pitch: 0 };
            one.bearing = traverse(one.bearing, lay.bearing, A.turn * delta);
            one.pitch += Math.max(-0.3 * delta, Math.min(0.3 * delta, lay.pitch - one.pitch));
            // The turret's own turn on the hull: a bearing (from -z toward
            // +x) is a turn of the world's (from +z) of a half turn less it.
            one.turret.rotation.y = wrap(Math.PI - one.bearing - at.heading);
            one.gun.rotation.x = -one.pitch;
            const due = shotsBy(plan[one.index], time);
            if (target && at.arrived && due > one.fired && Math.abs(wrap(lay.bearing - one.bearing)) < A.settle) {
                const muzzle = muzzleOf(at, one.bearing, one.pitch, A);
                const d = [target.chest[0] - muzzle[0], target.chest[1] - muzzle[1], target.chest[2] - muzzle[2]];
                const far = Math.hypot(d[0], d[1], d[2]) || 1;
                tracers.fire({ x: muzzle[0], y: muzzle[1], z: muzzle[2] }, { x: d[0] / far, y: d[1] / far, z: d[2] / far }, far);
                pending.push({ at: time + far / A.tracer.speed, point: target.chest.slice() });
                if (!calm && flashDue(time, flashedAt, A.flash)) {
                    light.burst(muzzle, 'flash');
                    flashedAt = time;
                    flashed += 1;
                }
                dust.burst([muzzle[0], 2, muzzle[2]], 'dust');
                heard.push({ kind: 'howitzer', point: muzzle });
                one.shotAt = time;
                shots += 1;
            }
            one.fired = due;
            one.barrel.position.z = A.barrel[1] / 2 - recoilOf(time - one.shotAt, A.gun);
            one.body.rotation.x = -rockOf(time - one.shotAt, A);
        }
        // Each shell strikes as its tracer arrives: a spark, and nothing more.
        pending = pending.filter((shell) => {
            if (shell.at > time) return true;
            if (!calm) light.burst(shell.point, 'hit');
            return false;
        });
        tracers.update(delta, eye);
        light.update(delta, eye);
        dust.update(delta, eye);
    }

    function reset() {
        for (const one of tanks) {
            one.fired = 0;
            one.shotAt = -Infinity;
            one.barrel.position.z = A.barrel[1] / 2;
            one.body.rotation.x = 0;
        }
        pending = [];
        heard = [];
        flashedAt = -Infinity;
        shots = 0;
        flashed = 0;
        light.clear();
        dust.clear();
    }

    return {
        group,
        tanks,
        tracers,
        sync,
        reset,
        /** The shots fired since this was last asked, for the sound. */
        takeHeard() {
            const out = heard;
            heard = [];
            return out;
        },
        /** For the tests and `?stats`. */
        state: () => ({
            tanks: tanks.length, shots, flashed, pending: pending.length,
            arrived: tanks.filter((one) => one.body.position.x === one.tank.to[0] && one.body.position.z === one.tank.to[1]).length,
            targets: tanks.map((one) => one.target), bearings: tanks.map((one) => one.bearing)
        })
    };
}
