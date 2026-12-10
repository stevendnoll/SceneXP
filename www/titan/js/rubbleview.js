// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * rubbleview.js - the boulders a titan throws, drawn: the one growing out
 * of its fist as it winds up, and each one in the air.
 *
 * WHERE EACH IS, IS rubble.js'S AND THE RULES'. This file draws what it is
 * told and decides nothing: a boulder is hit because the rules say a round
 * found it, not because of anything here.
 *
 * IT HAS TO BE SEEN TO BE SHOT. A dark rock against a dark city, four
 * hundred meters off, is nothing. So a boulder burns: its stone glows a
 * little of its own, a light the color of a titan's seams hangs on it,
 * never smaller than a mark the eye can find (as a rocket's glow is), and
 * it leaves a trail of dust, a puff for every so many meters it has flown,
 * so a pause lays none and every screen sees the same trail.
 *
 * TWO DRAW CALLS, made once: the lumps, and their lights. The lumps are lit
 * and take the scene's fog. The lights are added, and look after their own
 * fading, as every glow here does.
 */

import { arcOf, heldShare } from './rubble.min.js';
import { lumpOf } from './landmarkview.min.js';
import { glowTexture, billboardMatrix } from './effects.min.js';

/** The boulders in the scene. `motes` is the pool their dust is thrown into
 *  (moteview.js), the page's one. */
export function createRubbleView(scene, config, { motes = null } = {}) {
    const V = config.rubbleView;
    const R = config.rubble;

    const stone = new THREE.MeshLambertMaterial({ color: V.color, emissive: V.ember, flatShading: true, vertexColors: true });
    const lumps = new THREE.InstancedMesh(lumpOf(V.lump.seed, V.lump), stone, V.pool);
    lumps.name = 'boulders';
    lumps.frustumCulled = false;

    const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    glowMaterial.userData.selfFog = true;
    const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glowMaterial, V.pool);
    glows.name = 'boulder-glow';
    glows.frustumCulled = false;
    glows.renderOrder = 1000;

    const matrix = new THREE.Matrix4();
    const gone = new THREE.Matrix4().makeScale(0, 0, 0);
    const position = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const axis = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const tint = new THREE.Color();
    const light = new THREE.Color(V.glow.color);
    for (let i = 0; i < V.pool; i++) {
        lumps.setMatrixAt(i, gone);
        glows.setMatrixAt(i, gone);
        glows.setColorAt(i, tint.setRGB(0, 0, 0));
    }
    lumps.instanceMatrix.needsUpdate = true;
    glows.instanceMatrix.needsUpdate = true;
    scene.add(lumps, glows);

    // How many puffs of trail each boulder in the air has laid, by its id.
    const laid = new Map();
    let shown = 0;

    /** One boulder at a place: the lump, tumbling, and its light. */
    function put(index, point, size, spun, share, eye) {
        position.set(point[0], point[1], point[2]);
        axis.set(Math.sin(index * 1.9 + 0.4), 0.5, Math.cos(index * 1.3)).normalize();
        turn.setFromAxisAngle(axis, spun);
        scale.setScalar(size * share);
        lumps.setMatrixAt(index, matrix.compose(position, turn, scale));
        const far = Math.hypot(point[0] - eye.x, point[1] - eye.y, point[2] - eye.z);
        // Never smaller than a mark the eye can find.
        const wide = Math.max(size * V.glow.size, V.glow.minAngle * far) * share;
        const numbers = billboardMatrix(point, [eye.x, eye.y, eye.z], wide);
        glows.setMatrixAt(index, numbers ? matrix.fromArray(numbers) : gone);
        glows.setColorAt(index, tint.copy(light).multiplyScalar(V.glow.strength * share));
    }

    /**
     * One frame. `rocks` are the boulders in the air (the rules' own),
     * `held` the ones still in a fist (`{ point, size, t }`, `t` the seconds
     * into that throw), `lead` how many seconds past the rules' last step
     * the frame is drawn, and `time` the clock the dust is thrown on.
     */
    function sync({ rocks = [], held = [], lead = 0, time = 0 }, eye) {
        let n = 0;
        const flying = new Set();
        for (const rock of rocks) {
            if (n >= V.pool) break;
            const u = Math.min(1, (rock.t + lead) / rock.seconds);
            const point = arcOf(rock, u);
            put(n, point, rock.size, (rock.t + lead) * V.spin, 1, eye);
            n += 1;
            flying.add(rock.id);
            // Its trail: a puff for every so many meters over the ground.
            const flown = Math.hypot(rock.to[0] - rock.from[0], rock.to[2] - rock.from[2]) * Math.min(1, rock.t / rock.seconds);
            const owed = Math.floor(flown / V.trail.every);
            if (motes && owed > (laid.get(rock.id) || 0)) {
                motes.emit([{
                    at: point, v: [0, 1.5, 0], size: rock.size * V.trail.size, life: V.trail.life, grow: 2.2,
                    gravity: 0, drag: 0.6, wind: 5, color: V.trail.color
                }], time);
            }
            laid.set(rock.id, owed);
        }
        for (const one of held) {
            if (n >= V.pool) break;
            const share = heldShare(one.t, R);
            if (!(share > 0)) continue;
            put(n, one.point, one.size, one.t * V.spin * 0.3, share, eye);
            n += 1;
        }
        for (let i = n; i < shown; i++) {
            lumps.setMatrixAt(i, gone);
            glows.setMatrixAt(i, gone);
        }
        shown = n;
        for (const id of laid.keys()) if (!flying.has(id)) laid.delete(id);
        lumps.instanceMatrix.needsUpdate = true;
        glows.instanceMatrix.needsUpdate = true;
        if (glows.instanceColor) glows.instanceColor.needsUpdate = true;
    }

    /** Nothing in the air and nothing in a fist, for a new run. */
    function clear() {
        laid.clear();
        for (let i = 0; i < V.pool; i++) {
            lumps.setMatrixAt(i, gone);
            glows.setMatrixAt(i, gone);
        }
        shown = 0;
        lumps.instanceMatrix.needsUpdate = true;
        glows.instanceMatrix.needsUpdate = true;
    }

    return { lumps, glows, sync, clear, state: () => ({ shown }) };
}
