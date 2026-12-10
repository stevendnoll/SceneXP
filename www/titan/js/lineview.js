// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * lineview.js - the rest of the line, drawn (line.js says what is where).
 *
 * FEW DRAWS. Every howitzer's carriage is one instanced mesh and every
 * moving barrel another, the crates are one, the tents one, the masts one
 * and the trodden paths one. A helicopter is three: its body, merged from
 * its parts as the landmarks are, its rotor and its tail rotor.
 *
 * WHAT IS LIGHT FADES ITSELF, AND WHAT IS SOLID TAKES THE FOG, as everywhere
 * (tests/titan-fog). The muzzle flashes and the helicopters' tracers are
 * pools of their own, so nothing here is ever drawn out of the visitor's
 * budget or the neighbors'. The smoke is thrown into the page's one pool of
 * motes.
 */

import {
    howitzerParts, barrelPieces, firePlan, shotsBy, recoilOf, flashDue, boreOf, muzzleOf, muzzleSmoke, crateSpots, tentParts,
    radioParts, lampOn, heliParts, rotorParts, heliAt, busy, evadeOf, evadeLength
} from './line.min.js';
import { gunTarget, aimTo, turnToward, roundsBy, roundTo } from './ambient.min.js';
import { solidOf, partMaterial, stood } from './landmarkview.min.js';
import { createTracers, createBursts } from './effects.min.js';

/** The rest of the line in the scene. `motes` is the page's pool of smoke
 *  and dust (moteview.js). */
export function createLineView(scene, config, { mobile = false, motes = null } = {}) {
    const L = config.line;
    const Hz = L.howitzer;
    const top = config.world.ridge.top;
    const group = new THREE.Group();
    group.name = 'line';
    const material = partMaterial();
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const matrix = new THREE.Matrix4();
    const at3 = new THREE.Vector3();
    const turn4 = new THREE.Quaternion();
    const size3 = new THREE.Vector3();
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const tint = new THREE.Color();
    const eye = { x: 0, y: config.seat.eyeHeight, z: 0 };

    // ---- The howitzers: the carriages stand, and the barrels move.
    const spots = L.howitzers;
    const plan = firePlan(spots, Hz);
    group.add(stood(solidOf(howitzerParts(Hz), Hz.color), material,
        spots.map((spot) => ({ x: spot.x, y: top, z: spot.z, turn: -spot.yaw })), 'howitzers'));
    const pieces = barrelPieces(Hz);
    const barrels = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial({ color: Hz.steel, flatShading: true }), spots.length * pieces.length);
    barrels.name = 'howitzer-barrels';
    barrels.frustumCulled = false;
    group.add(barrels);
    const guns = spots.map((spot, index) => ({ spot, index, dir: boreOf(spot, Hz), fired: 0, shotAt: -Infinity, back: -1 }));

    /** Put a howitzer's barrel where it is, `back` meters into its recoil. */
    function layBarrel(gun, back) {
        if (gun.back === back) return false;
        gun.back = back;
        turn4.setFromEuler(euler.set(Hz.lift, -gun.spot.yaw, 0));
        pieces.forEach((piece, k) => {
            // Along the bore from the trunnion: toward the muzzle is
            // negative, and the recoil brings every piece back.
            const along = -piece.along - back;
            at3.set(gun.spot.x + gun.dir[0] * along, top + Hz.trunnion + gun.dir[1] * along, gun.spot.z + gun.dir[2] * along);
            size3.set(piece.size[0], piece.size[1], piece.size[2]);
            barrels.setMatrixAt(gun.index * pieces.length + k, matrix.compose(at3, turn4, size3));
        });
        return true;
    }
    for (const gun of guns) layBarrel(gun, 0);
    barrels.instanceMatrix.needsUpdate = true;

    // The flash at a muzzle: a pool of its own.
    const flashes = createBursts(scene, config, { kinds: { muzzle: Hz.flash }, size: spots.length, name: 'line-flashes' });

    // ---- What feeds them: crates, tents, masts and the trodden ground.
    const crates = crateSpots(L.crates, top);
    const crateMesh = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), Math.max(1, crates.length));
    crateMesh.name = 'line-crates';
    crateMesh.frustumCulled = false;
    const up = new THREE.Vector3(0, 1, 0);
    crates.forEach((crate, i) => {
        at3.set(crate.x, crate.y, crate.z);
        turn4.setFromAxisAngle(up, crate.turn);
        size3.set(crate.width, crate.height, crate.depth);
        crateMesh.setMatrixAt(i, matrix.compose(at3, turn4, size3));
        crateMesh.setColorAt(i, tint.set(crate.color));
    });
    crateMesh.instanceMatrix.needsUpdate = true;
    if (crateMesh.instanceColor) crateMesh.instanceColor.needsUpdate = true;
    group.add(crateMesh);

    group.add(stood(solidOf(tentParts(L.tent), L.tent.color), material,
        L.tents.map((tent) => ({ x: tent.x, y: top, z: tent.z, turn: tent.turn })), 'line-tents'));
    group.add(stood(solidOf(radioParts(L.mast), L.mast.color), material,
        L.mast.spots.map((spot) => ({ x: spot.x, y: top, z: spot.z })), 'line-masts'));
    // Each mast's lamp: lit, and dimmed by the fog like the mast it is on.
    const lampMaterial = new THREE.MeshBasicMaterial({ color: L.mast.lamp.color, fog: true });
    const lamps = L.mast.spots.map((spot) => {
        const lamp = new THREE.Mesh(cube, lampMaterial);
        lamp.name = 'line-lamp';
        lamp.scale.setScalar(L.mast.lamp.size);
        lamp.position.set(spot.x, top + L.mast.height + L.mast.lamp.size / 2, spot.z);
        group.add(lamp);
        return lamp;
    });

    const paths = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial({ color: L.paths.color }), L.paths.strips.length);
    paths.name = 'line-paths';
    paths.frustumCulled = false;
    L.paths.strips.forEach((strip, i) => {
        at3.set(strip.x, top + L.paths.lift / 2, strip.z);
        turn4.setFromAxisAngle(up, strip.turn || 0);
        size3.set(strip.width, L.paths.lift, strip.length);
        paths.setMatrixAt(i, matrix.compose(at3, turn4, size3));
    });
    paths.instanceMatrix.needsUpdate = true;
    group.add(paths);

    // ---- The helicopters.
    const H = L.helis;
    const body = solidOf(heliParts(H), H.color);
    const rotorGeometry = solidOf(rotorParts(H.rotor), H.glass);
    const tailGeometry = new THREE.BoxGeometry(0.08, H.tail.span, H.tail.chord);
    const blade = new THREE.MeshLambertMaterial({ color: H.glass, flatShading: true });
    const helis = H.spots.filter((spot) => !mobile || spot.phone).map((spot, index) => {
        const craft = new THREE.Group();
        craft.name = 'helicopter';
        craft.rotation.order = 'YXZ';
        craft.scale.setScalar(H.scale);
        const hull = new THREE.Mesh(body, material);
        hull.name = 'helicopter-body';
        const rotor = new THREE.Mesh(rotorGeometry, material);
        rotor.name = 'helicopter-rotor';
        rotor.position.y = H.rotor.lift;
        const tail = new THREE.Mesh(tailGeometry, blade);
        tail.name = 'helicopter-tail-rotor';
        tail.position.set(H.tail.at[0], H.tail.at[1], H.tail.at[2]);
        craft.add(hull, rotor, tail);
        const now = heliAt(spot, index, 0, H);
        craft.position.set(now.point[0], now.point[1], now.point[2]);
        const yaw = aimTo(now.point, H.watch).yaw;
        craft.rotation.set(-H.nose, -yaw, now.roll);
        group.add(craft);
        return { spot, index, craft, rotor, tail, yaw, fired: 0 };
    });
    // Their tracers: cold, thin, and a pool of their own.
    const tracers = createTracers(scene, { ...config, tracers: H.tracers });
    tracers.mesh.name = 'line-tracers';

    scene.add(group);
    let shells = 0;
    let rounds = 0;
    // WHAT WAS FIRED, FOR THE SOUND (T8 round 2): each howitzer's shell and
    // each helicopter's round, until main.js takes them (`takeHeard`).
    let heard = [];
    // When a muzzle last flashed, anywhere on the line, and how many have.
    let flashedAt = -Infinity;
    let flashed = 0;

    /**
     * One frame. `time` is the clock the background runs on (the run's own
     * while one is on), which is what the guns fire by, and `clock` one
     * that never starts again (the setting's), which is what the
     * helicopters hang by, so none of them jumps as a run begins. `delta`
     * is the seconds since the last frame (none while paused), `titans`
     * what the rules say of each one out (`{ living, stage, range, chest }`),
     * `strength` the background's, 0 to 1, and `calm` whether calmer
     * effects are on. `broke` is how long ago each helicopter (by its
     * number here) broke off, struck by the visitor's own gun, on the run's
     * clock (friends.js brokeOff), or null: one breaking off runs out and
     * comes back (line.js evadeOf), and holds its fire till it is home.
     */
    function sync({ time, clock = time, delta = 0, titans = [], strength = 0, calm = false, broke = [] }) {
        const firing = busy(titans, strength) > 0;
        let moved = false;
        for (const gun of guns) {
            const due = shotsBy(plan[gun.index], time);
            if (firing && due > gun.fired) {
                gun.shotAt = time;
                shells += 1;
                const muzzle = muzzleOf(gun.spot, Hz, top);
                heard.push({ kind: 'howitzer', point: muzzle });
                if (!calm && flashDue(time, flashedAt, Hz.flash)) {
                    flashes.burst(muzzle, 'muzzle');
                    flashedAt = time;
                    flashed += 1;
                }
                if (motes) motes.emit(muzzleSmoke(muzzle, gun.dir, Hz.seed + shells * 7919, Hz.smoke), time);
            }
            gun.fired = due;
            moved = layBarrel(gun, recoilOf(time - gun.shotAt, Hz)) || moved;
        }
        if (moved) barrels.instanceMatrix.needsUpdate = true;
        flashes.update(delta, eye);

        lamps.forEach((lamp, i) => { lamp.visible = lampOn(i, time, L.mast.lamp); });

        // The helicopters: on station, facing the nearest titan that has
        // emerged, and firing at it in bursts.
        const target = strength > 0 ? gunTarget(titans) : null;
        for (const heli of helis) {
            heli.craft.visible = strength > 0;
            const hung = heliAt(heli.spot, heli.index, clock, H);
            const since = broke[heli.index];
            const breaking = since !== null && since !== undefined && since >= 0 && since < evadeLength(H.evade);
            const off = evadeOf(heli.spot, breaking ? since : -1, H.evade);
            const now = { point: [hung.point[0] + off.offset[0], hung.point[1] + off.offset[1], hung.point[2] + off.offset[2]], roll: hung.roll + off.roll };
            heli.breaking = breaking;
            const want = aimTo(now.point, target ? target.chest : H.watch);
            heli.yaw = turnToward(heli.yaw, want.yaw, H.turn * delta);
            heli.craft.position.set(now.point[0], now.point[1], now.point[2]);
            heli.craft.rotation.set(-H.nose, -heli.yaw, now.roll);
            heli.rotor.rotation.y = clock * H.rotor.spin + heli.index;
            heli.tail.rotation.x = clock * H.tail.spin + heli.index;
            const due = roundsBy(heli.index, time, strength, H.gun);
            if (target && !breaking && due > heli.fired && Math.abs(heli.yaw - want.yaw) < 0.08) {
                // From under its nose, which is ahead of it the way it faces.
                const reach = -H.gun.at[2] * H.scale;
                const from = [now.point[0] + Math.sin(heli.yaw) * reach, now.point[1] + H.gun.at[1] * H.scale, now.point[2] - Math.cos(heli.yaw) * reach];
                for (let shot = heli.fired; shot < Math.min(due, heli.fired + 3); shot++) {
                    const round = roundTo(from, target.chest, heli.index + 40, shot, H.gun);
                    tracers.fire({ x: from[0], y: from[1], z: from[2] }, { x: round.dir[0], y: round.dir[1], z: round.dir[2] }, round.far);
                    rounds += 1;
                    heard.push({ kind: 'round', point: from });
                }
            }
            heli.fired = due;
        }
        tracers.update(delta, eye);
    }

    /** A new run: every barrel run out, and the plan from its start. */
    function reset() {
        for (const gun of guns) {
            gun.fired = 0;
            gun.shotAt = -Infinity;
            layBarrel(gun, 0);
        }
        barrels.instanceMatrix.needsUpdate = true;
        for (const heli of helis) heli.fired = 0;
        flashes.clear();
        shells = 0;
        rounds = 0;
        heard = [];
        flashedAt = -Infinity;
        flashed = 0;
    }

    return {
        group, barrels, crates: crateMesh, lamps, paths, helis, flashes, tracers, sync, reset,
        /** What was fired since this was last asked, for the sound. */
        takeHeard() {
            const out = heard;
            heard = [];
            return out;
        },
        state: () => ({
            shells, flashed, rounds, helis: helis.length, tracers: tracers.active(), yaw: helis.map((heli) => heli.yaw),
            breaking: helis.map((heli) => Boolean(heli.breaking))
        })
    };
}
