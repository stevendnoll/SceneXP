// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * bomberview.js - the bombers and their contrails, drawn (bombers.js says
 * where and when).
 *
 * THE PLANES are a few plain meshes of one merged shape, lit like the
 * landmarks and taking the fog. THE CONTRAILS are ONE ribbon mesh for all
 * of them: each point of a trail is a pair of vertices either side of it,
 * turned to face the seat (which never moves), with its own fade in the
 * vertices' alpha. They are the sky's own color (backdrop.js skyTone), set
 * from the look each frame, so the storm greys them and a flash of
 * lightning lights them with the clouds, and like the clouds they look
 * after their own fading (tests/titan-fog).
 *
 * FOR THE SOUND (T8): each flight is put in the outbox as it sets out, with
 * the way its leader flies, for main.js to take (`takeHeard`).
 */

import { bomberParts, flightsAt, planeAt, trailOf, trailLength } from './bombers.min.js';
import { skyTone } from './backdrop.min.js';
import { solidOf, partMaterial } from './landmarkview.min.js';

// Two flights' worth: one going over, and the last one's contrails fading.
const FLIGHTS = 2;
const SIDES = [-1, 1];

/**
 * The bombers in the scene. `sync({ time, look, wind })`: `time` is the
 * setting's clock (they keep it, and a new run does not bring a flight
 * back), `look` what the stage was just given (weather.js lookAt), `wind`
 * 0 to 1. `show(on)` puts them away while the fog is on, as the sky's
 * things are.
 */
export function createBomberView(scene, config) {
    const B = config.bombers;
    const eye = [0, config.seat.eyeHeight, 0];
    const group = new THREE.Group();
    group.name = 'bombers';

    const shape = solidOf(bomberParts(B.plane), B.plane.color);
    const material = partMaterial();
    const planes = Array.from({ length: FLIGHTS * B.count }, () => {
        const mesh = new THREE.Mesh(shape, material);
        mesh.name = 'bomber';
        mesh.rotation.order = 'YXZ';
        mesh.visible = false;
        group.add(mesh);
        return mesh;
    });

    // The contrails: a ribbon of `per` points for each engine of each plane.
    const per = trailLength(B);
    const trails = FLIGHTS * B.count * SIDES.length;
    const positions = new Float32Array(trails * per * 2 * 3);
    const colors = new Float32Array(trails * per * 2 * 4).fill(1);
    const index = [];
    for (let t = 0; t < trails; t++) {
        for (let k = 0; k < per - 1; k++) {
            const a = (t * per + k) * 2;
            index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    geometry.setIndex(index);
    const paint = new THREE.MeshBasicMaterial({
        color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    paint.userData.selfFog = true;
    const contrails = new THREE.Mesh(geometry, paint);
    contrails.name = 'contrails';
    contrails.frustumCulled = false;
    group.add(contrails);
    scene.add(group);

    let heard = [];
    let told = -1;
    let flying = 0;
    let drawnPoints = 0;
    let live = 0;

    /** Write trail `t`'s points as a ribbon facing the seat, and fold away
     *  whatever of its length is unused. */
    function lay(t, points, dir) {
        const base = t * per;
        for (let k = 0; k < per; k++) {
            const p = points[Math.min(k, points.length - 1)];
            const v = (base + k) * 2;
            if (!p) {
                for (const n of [v, v + 1]) {
                    positions.fill(0, n * 3, n * 3 + 3);
                    colors[n * 4 + 3] = 0;
                }
                continue;
            }
            // Across the trail and across the line of sight to it.
            const toEye = [p.point[0] - eye[0], p.point[1] - eye[1], p.point[2] - eye[2]];
            let sx = dir[1] * toEye[2] - dir[2] * toEye[1];
            let sy = dir[2] * toEye[0] - dir[0] * toEye[2];
            let sz = dir[0] * toEye[1] - dir[1] * toEye[0];
            const n = Math.hypot(sx, sy, sz) || 1;
            const half = p.width / 2 / n;
            sx *= half;
            sy *= half;
            sz *= half;
            positions.set([p.point[0] - sx, p.point[1] - sy, p.point[2] - sz, p.point[0] + sx, p.point[1] + sy, p.point[2] + sz], v * 3);
            const alpha = k < points.length ? p.alpha : 0;
            colors[v * 4 + 3] = alpha;
            colors[(v + 1) * 4 + 3] = alpha;
            if (k < points.length) drawnPoints += 1;
        }
    }

    function sync({ time, look = null, wind = 0 }) {
        const flights = flightsAt(time, B).slice(-FLIGHTS);
        flying = 0;
        drawnPoints = 0;
        live = flights.length;
        for (const flight of flights) {
            if (flight.k > told && time >= flight.at) {
                told = flight.k;
                heard.push({
                    kind: 'flight',
                    now: time,
                    from: flight.at,
                    to: flight.at + flight.seconds,
                    positionAt: (t) => {
                        const leader = planeAt(flight, 0, t, B);
                        return leader && leader.flying ? leader.point : null;
                    }
                });
            }
        }
        for (let f = 0; f < FLIGHTS; f++) {
            const flight = flights[f] || null;
            for (let i = 0; i < B.count; i++) {
                const mesh = planes[f * B.count + i];
                const at = flight ? planeAt(flight, i, time, B) : null;
                // Kept in a name of its own and not read back off the mesh.
                const flies = Boolean(at && at.flying);
                mesh.visible = flies;
                if (flies) {
                    flying += 1;
                    mesh.position.set(at.point[0], at.point[1], at.point[2]);
                    mesh.rotation.set(-Math.asin(at.dir[1]), Math.atan2(at.dir[0], at.dir[2]), 0);
                }
                SIDES.forEach((side, s) => {
                    const t = (f * B.count + i) * SIDES.length + s;
                    lay(t, flight ? trailOf(flight, i, side, time, wind, B) : [], flight ? flight.dir : [0, 0, 1]);
                });
            }
        }
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
        if (look) {
            const c = skyTone(look, B.trail.mix, B.trail.shade);
            paint.color.setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
        }
    }

    sync({ time: 0 });
    return {
        group,
        planes,
        contrails,
        sync,
        show(on) {
            group.visible = Boolean(on);
        },
        /** The flights that set out since this was last asked, for the sound. */
        takeHeard() {
            const out = heard;
            heard = [];
            return out;
        },
        state: () => ({ flights: live, flying, points: drawnPoints, shown: group.visible })
    };
}
