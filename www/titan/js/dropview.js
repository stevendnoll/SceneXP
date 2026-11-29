// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * dropview.js - paratroopers over the other fight, drawn (drops.js says
 * where and when): the transports crossing on their pass, and each man of
 * the stick falling free, his canopy filling, and coming down under it.
 *
 * DRAWN LARGER THAN LIFE (`drops.scale`, the men `jumper.big` more again,
 * the transports `plane.scale`), as the helicopters are: a canopy seven
 * meters across is a speck at a kilometer, and a stick of them across the
 * sky is the picture. Everything is lit, takes the scene's fog, and is a
 * few draws: the transports' meshes, one instanced canopy, one instanced
 * figure for the men under them, and one set of lines.
 *
 * ONE THING, NOT TWO (Steve's QA, 2026-11-29: the men read as "dark/black
 * rectangles"). Each man is a figure (drops.js jumperParts), and his lines
 * run from his hands to his canopy's skirt. A line is a pixel wide at any
 * distance, so even where the man is three pixels tall the lines draw him
 * and his canopy together as one shape. He, his lines and his canopy swing
 * together from the skirt, so it is the man who swings under the canopy,
 * as a real one does; before, each rocked on its own middle.
 *
 * NOTHING IS ADDED UP FRAME BY FRAME: each is where drops.js says on the
 * setting's clock, so a pause holds them and a page opened late shows a
 * drop as far through as it is.
 *
 * FOR THE SOUND: each drop's transports are put in the outbox as they set
 * out, with the way their leader flies, as the bombers are (`flight`).
 */

import { transportParts, dropsAt, transportAt, jumperAt, jumpersOf, jumperParts, HANDS, CANOPY_PROFILE, SKIRT } from './drops.min.js';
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
    const C = D.canopy;
    const bouts = createBouts(config);
    const count = jumpersOf(D, mobile ? D.thin : 1);
    const most = D.planes * count;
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

    // A canopy: turned from its profile, its skirt at the origin and its
    // crown up. Both sides drawn, as from below the seat looks up into it.
    const lathe = new THREE.LatheGeometry(CANOPY_PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), C.gores);
    const canopies = new THREE.InstancedMesh(lathe, new THREE.MeshLambertMaterial({ color: C.color, flatShading: true, side: THREE.DoubleSide }), most);
    canopies.name = 'drop-canopies';
    canopies.frustumCulled = false;
    const men = new THREE.InstancedMesh(solidOf(jumperParts(D.jumper), D.jumper.color), partMaterial(), most);
    men.name = 'drop-jumpers';
    men.frustumCulled = false;
    // Each man's lines, two points a line, written where they are each frame.
    const ends = new Float32Array(most * D.lines.count * 6);
    const endsAttribute = new THREE.BufferAttribute(ends, 3);
    endsAttribute.setUsage(THREE.DynamicDrawUsage);
    const lineShape = new THREE.BufferGeometry();
    lineShape.setAttribute('position', endsAttribute);
    const lines = new THREE.LineSegments(lineShape, new THREE.LineBasicMaterial({
        color: D.lines.color, transparent: true, opacity: D.lines.opacity, depthWrite: false, fog: true
    }));
    lines.name = 'drop-lines';
    lines.frustumCulled = false;
    group.add(canopies, men, lines);
    scene.add(group);

    const matrix = new THREE.Matrix4();
    const euler = new THREE.Euler(0, 0, 0, 'XYZ');
    const swing = new THREE.Quaternion();
    const facing = new THREE.Quaternion();
    const fall = new THREE.Quaternion();
    const body = new THREE.Quaternion();
    const hung = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const skirt = new THREE.Vector3();
    const feet = new THREE.Vector3();
    const top = new THREE.Vector3();
    const point = new THREE.Vector3();
    const size = new THREE.Vector3();
    const S = D.scale;
    const big = S * D.jumper.big;
    let heard = [];
    let told = -1;
    let shown = { transports: 0, falling: 0, open: 0, down: 0, lines: 0 };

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
        shown = { transports: 0, falling: 0, open: 0, down: 0, lines: 0 };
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
        let segments = 0;
        for (let p = 0; p < D.planes && drop; p++) {
            for (let j = 0; j < count; j++) {
                const man = jumperAt(drop, p, j, time, wind, D, count);
                if (!man) continue;
                const r = C.radius * S * man.size;
                const spread = man.open * (1 - man.down * 0.3);
                const tall = man.open * (1 - man.down * 0.9);
                // The skirt over him: paid out as the canopy fills, and
                // down onto the ground, downwind of him, as it collapses.
                const lift = C.lift * S * (0.3 + 0.7 * Math.min(1, man.open * 1.5)) * (1 - man.down);
                skirt.set(man.point[0], man.point[1] + lift, man.point[2]);
                swing.setFromEuler(euler.set(man.tilt[0], 0, man.tilt[1]));
                facing.setFromAxisAngle(up, man.yaw);
                hung.multiplyQuaternions(swing, facing);
                // The man hangs from the skirt and swings under it; tumbling
                // a little while he falls free, and laid down as he lands.
                feet.set(0, -lift, 0).applyQuaternion(swing).add(skirt);
                fall.setFromEuler(euler.set((1 - man.open) * 0.6 * Math.sin(time * 3 + j), 0, man.down * 1.4));
                body.multiplyQuaternions(hung, fall);
                men.setMatrixAt(n, matrix.compose(feet, body, size.set(big, big, big)));
                if (spread > 0.01 && tall > 0.01) {
                    top.copy(skirt);
                    top.x += r * 0.8 * man.down;
                    canopies.setMatrixAt(n, matrix.compose(top, hung, size.set(r * spread, C.height * S * man.size * tall, r * spread)));
                    if (man.down > 0) shown.down += 1;
                    else shown.open += 1;
                    // His lines, hand to skirt, until his canopy lies down.
                    if (man.open > 0.02 && man.down < 0.5) {
                        for (let i = 0; i < D.lines.count; i++) {
                            const a = ((i + 0.5) / D.lines.count) * Math.PI * 2;
                            const hand = HANDS[Math.cos(a) < 0 ? 0 : 1];
                            const o = segments * 6;
                            point.set(hand[0] * big, hand[1] * big, hand[2] * big).applyQuaternion(body).add(feet);
                            ends[o] = point.x;
                            ends[o + 1] = point.y;
                            ends[o + 2] = point.z;
                            point.set(Math.cos(a) * SKIRT * r * spread, 0, Math.sin(a) * SKIRT * r * spread).applyQuaternion(hung).add(top);
                            ends[o + 3] = point.x;
                            ends[o + 4] = point.y;
                            ends[o + 5] = point.z;
                            segments += 1;
                        }
                    }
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
        lineShape.setDrawRange(0, segments * 2);
        endsAttribute.needsUpdate = true;
        shown.lines = segments;
    }

    return {
        group,
        transports,
        canopies,
        men,
        lines,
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
