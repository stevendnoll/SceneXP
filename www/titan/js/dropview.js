// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * dropview.js - paratroopers over the other fight, drawn (drops.js says
 * where and when): the transports crossing on their pass, and each man of
 * the stick falling free, his canopy opening, and coming down under it.
 *
 * DRAWN LARGER THAN LIFE (`drops.scale`, the transports `plane.scale`), as
 * the helicopters are: a canopy seven meters across is a speck at a
 * kilometer, and a stick of them across the sky is the picture. Everything
 * is lit, takes the scene's fog, and is a few draws: the transports'
 * meshes, one instanced dome for the canopies, one instanced box for the
 * men under them.
 *
 * NOTHING IS ADDED UP FRAME BY FRAME: each is where drops.js says on the
 * setting's clock, so a pause holds them and a page opened late shows a
 * drop as far through as it is.
 *
 * FOR THE SOUND: each drop's transports are put in the outbox as they set
 * out, with the way their leader flies, as the bombers are (`flight`).
 */

import { transportParts, dropsAt, transportAt, jumperAt, jumpersOf } from './drops.min.js';
import { createBouts } from './farfight.min.js';
import { solidOf, partMaterial } from './landmarkview.min.js';

/**
 * The drops in the scene. `sync({ time, wind })`: `time` is the setting's
 * clock, `wind` 0 to 1. `show(on)` puts them away while the fog is on, as
 * the sky's things are. `config.farfight` must be the other fight's own, so
 * the zone is where its bout is.
 */
export function createDropView(scene, config, { mobile = false } = {}) {
    const D = config.drops;
    const P = D.plane;
    const bouts = createBouts(config);
    const count = jumpersOf(D, mobile ? D.thin : 1);
    const group = new THREE.Group();
    group.name = 'drops';

    const shape = solidOf(transportParts(P), P.color);
    const material = partMaterial();
    const transports = Array.from({ length: D.planes }, () => {
        const mesh = new THREE.Mesh(shape, material);
        mesh.name = 'drop-transport';
        mesh.rotation.order = 'YXZ';
        mesh.scale.setScalar(P.scale);
        mesh.visible = false;
        group.add(mesh);
        return mesh;
    });

    // A canopy: a shallow dome, its rim at the origin and its crown up.
    const dome = new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2);
    const canopies = new THREE.InstancedMesh(dome, new THREE.MeshLambertMaterial({ color: D.canopy.color, flatShading: true }), D.planes * count);
    canopies.name = 'drop-canopies';
    canopies.frustumCulled = false;
    const men = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: D.jumper.color, flatShading: true }), D.planes * count);
    men.name = 'drop-jumpers';
    men.frustumCulled = false;
    group.add(canopies, men);
    scene.add(group);

    const matrix = new THREE.Matrix4();
    const at = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    const size = new THREE.Vector3();
    const S = D.scale;
    let heard = [];
    let told = -1;
    let shown = { transports: 0, falling: 0, open: 0, down: 0 };

    function sync({ time, wind = 0 }) {
        const drop = dropsAt(time, config, bouts).slice(-1)[0] || null;
        if (drop && drop.k > told && time >= drop.at) {
            told = drop.k;
            heard.push({
                kind: 'flight', now: time, from: drop.at, to: drop.at + D.across / D.speed,
                positionAt: (t) => {
                    const lead = transportAt(drop, 0, t, D);
                    return lead && lead.flying ? lead.point : null;
                }
            });
        }
        shown = { transports: 0, falling: 0, open: 0, down: 0 };
        transports.forEach((mesh, p) => {
            const plane = drop ? transportAt(drop, p, time, D) : null;
            // Kept in a name of its own and not read back off the mesh (the
            // test stand-in does not keep what it is given).
            const flies = Boolean(plane && plane.flying);
            mesh.visible = flies;
            if (!flies) return;
            shown.transports += 1;
            mesh.position.set(plane.point[0], plane.point[1], plane.point[2]);
            mesh.rotation.set(0, Math.atan2(plane.dir[0], plane.dir[2]), 0);
        });
        let n = 0;
        for (let p = 0; p < D.planes && drop; p++) {
            for (let j = 0; j < count; j++) {
                const man = jumperAt(drop, p, j, time, wind, D, count);
                if (!man) continue;
                // The man: upright under an open canopy, tumbling a little
                // while he falls free; laid down as he lands.
                const lying = man.down;
                euler.set(man.sway + (1 - man.open) * 0.6 * Math.sin(time * 3 + j), Math.atan2(drop.u[0], drop.u[1]), lying * 1.4);
                turn.setFromEuler(euler);
                const B = D.jumper.size;
                at.set(man.point[0], man.point[1] + (B[1] / 2) * S * (1 - lying * 0.8), man.point[2]);
                men.setMatrixAt(n, matrix.compose(at, turn, size.set(B[0] * S, B[1] * S, B[2] * S)));
                // The canopy over him, opening, and on the ground falling in.
                const spread = man.open * (1 - man.down * 0.5);
                const tall = man.open * (1 - man.down * 0.9);
                if (spread > 0.01 && tall > 0.01) {
                    const r = D.canopy.radius * S;
                    euler.set(man.sway, 0, man.sway * 0.5);
                    turn.setFromEuler(euler);
                    at.set(man.point[0], man.point[1] + (B[1] + 3.2) * S * (1 - man.down), man.point[2]);
                    canopies.setMatrixAt(n, matrix.compose(at, turn, size.set(r * spread, D.canopy.height * S * tall, r * spread)));
                    if (man.down > 0) shown.down += 1;
                    else shown.open += 1;
                } else {
                    canopies.setMatrixAt(n, matrix.makeScale(0, 0, 0));
                    shown.falling += 1;
                }
                n += 1;
            }
        }
        men.count = n;
        canopies.count = n;
        men.instanceMatrix.needsUpdate = true;
        canopies.instanceMatrix.needsUpdate = true;
    }

    return {
        group,
        transports,
        canopies,
        men,
        sync,
        show(on) {
            group.visible = Boolean(on);
        },
        /** The drops that went in since this was last asked, for the sound. */
        takeHeard() {
            const out = heard;
            heard = [];
            return out;
        },
        /** For the tests and `?stats`: what was drawn on the last frame. */
        state: () => ({ ...shown, shown: group.visible })
    };
}
