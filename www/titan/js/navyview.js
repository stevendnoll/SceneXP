// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * navyview.js - the warship, drawn (navy.js says what and when).
 *
 * A hull merged from its parts as the landmarks are, three turrets that
 * turn on it, each with its barrels, riding the same swell the freighter
 * does (sea.js shipAt). Its muzzle flashes and the blooms where its shells
 * come down are a pool of light of their own (effects.js createBursts),
 * and its smoke and the dust are thrown into the page's one pool of motes.
 *
 * WHAT IS LIGHT FADES ITSELF, AND WHAT IS SOLID TAKES THE FOG, as
 * everywhere (tests/titan-fog). No flash under calmer effects, and none
 * within the config's gap of the last.
 *
 * FOR THE SOUND (T8): each turret's shot and each shell's landing is put in
 * the outbox as it happens, for main.js to take (`takeHeard`).
 */

import {
    warshipParts, turretParts, barrelOffsets, turretLocal, turretWorld, bearingTo, trainToward, wrap,
    salvoTime, markOf, shellPoint, shotTime, landTime, muzzleOf, recoilOf, shellDust
} from './navy.min.js';
import { busy, muzzleSmoke, flashDue } from './line.min.js';
import { shipAt } from './sea.min.js';
import { solidOf, partMaterial } from './landmarkview.min.js';
import { createBursts } from './effects.min.js';

/**
 * The warship in the scene. `sync({ time, clock, delta, titans, strength,
 * calm, sea })`: `time` is the run's clock (it fires by it), `clock` the
 * setting's (it rides the swell by it), `titans` what the line is told of
 * each (`{ living, out, ... }`), `strength` the background's, `sea` the
 * weather's swell. `reset()` is a new run. `always` (a QA address) fires
 * whether or not a titan is out.
 */
export function createNavyView(scene, config, { motes = null, always = false } = {}) {
    const N = config.navy;
    const F = N.fire;
    const T = N.turret;
    const eye = { x: 0, y: config.seat.eyeHeight, z: 0 };
    const group = new THREE.Group();
    group.name = 'navy';
    const material = partMaterial();

    // The ship: the hull and what is fixed on it.
    const ship = new THREE.Group();
    ship.name = 'warship-group';
    ship.rotation.order = 'YXZ';
    const hull = new THREE.Mesh(solidOf(warshipParts(N), N.ship.color), material);
    hull.name = 'warship';
    ship.add(hull);

    // The turrets: each a housing that turns, and its barrels, which kick.
    const housing = solidOf(turretParts(T), N.ship.color);
    const barrelGeometry = new THREE.BoxGeometry(T.bore, T.bore, T.barrel);
    const steel = new THREE.MeshLambertMaterial({ color: N.ship.dark, flatShading: true });
    const offsets = barrelOffsets(T);
    const turrets = N.turrets.map((turret, index) => {
        const mount = new THREE.Group();
        mount.name = 'warship-turret-mount';
        const local = turretLocal(turret, N);
        mount.position.set(local[0], local[1], local[2]);
        const body = new THREE.Mesh(housing, material);
        body.name = 'warship-turret';
        mount.add(body);
        // The guns rise together on one pivot at the face.
        const guns = new THREE.Group();
        guns.position.set(0, T.size[1] * 0.55, -T.size[2] / 2);
        guns.rotation.x = T.elevation;
        mount.add(guns);
        const barrels = offsets.map((x) => {
            const barrel = new THREE.Mesh(barrelGeometry, steel);
            barrel.name = 'warship-barrel';
            barrel.position.set(x, 0, -T.barrel / 2);
            guns.add(barrel);
            return barrel;
        });
        ship.add(mount);
        return { turret, index, mount, barrels, yaw: N.ship.heading, shotAt: -Infinity, back: -1 };
    });
    group.add(ship);
    scene.add(group);

    // The flashes at the muzzles, and the blooms where the shells come down.
    const bursts = createBursts(scene, config, { kinds: { muzzle: F.flash, blast: N.shells.blast }, size: 16, name: 'navy-flashes' });

    let fired = 0;
    let queue = [];
    let landings = [];
    let heard = [];
    let shots = 0;
    let landed = 0;
    let salvos = 0;
    let flashedAt = -Infinity;
    let place = shipAt(0, config.weather.sea.calm, config, N.ship);

    /** Lay a turret's barrels `back` meters into their recoil. */
    function layBarrels(one, back) {
        if (one.back === back) return;
        one.back = back;
        for (const barrel of one.barrels) barrel.position.z = -T.barrel / 2 + back;
    }

    function ride(clock, sea) {
        place = shipAt(clock, sea, config, N.ship);
        ship.position.set(place.x, place.y, place.z);
        // Its bow is built toward -z: turned to its heading, then tipped.
        ship.rotation.set(place.pitch, -place.heading, -place.roll);
    }

    function sync({ time, clock = time, delta = 0, titans = [], strength = 0, calm = false, sea = config.weather.sea.calm }) {
        ride(clock, sea);
        const on = always || busy(titans, strength) > 0;

        // Every salvo that is due: fired if a titan is out, and passed over
        // if not, so a quiet field never saves up a backlog.
        while (salvoTime(fired, F) <= time) {
            if (on) {
                salvos += 1;
                for (let i = 0; i < turrets.length; i++) queue.push({ at: shotTime(fired, i, N), k: fired, i });
            }
            fired += 1;
        }

        // The turrets turn toward the next salvo's mark.
        const mark = markOf(fired, N);
        for (const one of turrets) {
            const want = bearingTo(turretWorld(place, one.turret, N), mark);
            one.yaw = trainToward(one.yaw, want, T.turn * delta);
            one.mount.rotation.y = -wrap(one.yaw - place.heading);
        }

        // Each turret's shot as it comes.
        const due = queue.filter((shot) => shot.at <= time);
        queue = queue.filter((shot) => shot.at > time);
        for (const shot of due) {
            const one = turrets[shot.i];
            one.shotAt = shot.at;
            shots += 1;
            // The guns of this salvo were trained on its own mark.
            const bearing = bearingTo(turretWorld(place, one.turret, N), markOf(shot.k, N));
            const muzzle = muzzleOf(turretWorld(place, one.turret, N), bearing, N);
            if (!calm && flashDue(time, flashedAt, F.flash)) {
                bursts.burst(muzzle.point, 'muzzle');
                flashedAt = time;
            }
            if (motes) motes.emit(muzzleSmoke(muzzle.point, muzzle.dir, F.seed + shots * 7919, F.smoke), time);
            heard.push({ kind: 'naval', point: muzzle.point });
            landings.push({ at: landTime(shot.k, shot.i, N), point: shellPoint(shot.k, shot.i, N), seed: F.seed + shots * 131 });
        }

        // And each shell as it comes down, in the city.
        const down = landings.filter((one) => one.at <= time);
        landings = landings.filter((one) => one.at > time);
        for (const one of down) {
            landed += 1;
            bursts.burst(one.point, 'blast');
            if (motes) motes.emit(shellDust(one.point, one.seed, N.shells.dust), time);
            heard.push({ kind: 'shellfall', point: one.point });
        }

        for (const one of turrets) layBarrels(one, recoilOf(time - one.shotAt, F));
        bursts.update(delta, eye);
    }

    /** A new run: nothing in the air, every barrel home, the schedule from its start. */
    function reset() {
        fired = 0;
        queue = [];
        landings = [];
        heard = [];
        shots = 0;
        landed = 0;
        salvos = 0;
        flashedAt = -Infinity;
        bursts.clear();
        for (const one of turrets) {
            one.shotAt = -Infinity;
            layBarrels(one, 0);
        }
    }

    ride(0, config.weather.sea.calm);
    return {
        group,
        ship,
        hull,
        turrets,
        bursts,
        sync,
        reset,
        /** What was fired and what came down since this was last asked, for
         *  the sound. */
        takeHeard() {
            const out = heard;
            heard = [];
            return out;
        },
        state: () => ({
            salvos, shots, landed, inAir: landings.length,
            place: { x: place.x, y: place.y, z: place.z, heading: place.heading },
            yaw: turrets.map((one) => one.yaw), back: turrets.map((one) => one.back)
        })
    };
}
