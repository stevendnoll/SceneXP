// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * cameoview.js - the visitor's own avatar in the trench, drawn (TASKS T12).
 *
 * LOADED ONLY WHEN AN AVATAR IS SAVED. main.js imports this file with
 * import(), after the shared cameo part has built the figure, so a visitor
 * without one downloads neither it nor the hand shapes it uses, and the
 * build's modulepreload list (static imports only) never names it.
 *
 * cameo.js says where it stands and how. This file poses the avatar's own
 * figure to match: its arms by the rig's own angles (the crowd's poses, the
 * same numbers the soldiers beside it are baked in), its hands closed into
 * fists round the rifle (the shared hands part), the leading hand open for
 * the wave, and the whole figure turned toward the gun when cameo.js says.
 * It lays the rifle from the fists AS DRAWN, and lights a flash at its
 * muzzle when its soldier would fire.
 *
 * THE AIM IS SOLVED FOR ITS BUILD. The soldiers' aiming arms were searched on
 * the crowd's one figure to bring the hands together 20 centimeters apart.
 * An avatar may be broader or slighter, so the same angles would leave its
 * fists apart on a broad one and crossed on a slight one. The arms' inward
 * swing is searched again here on the avatar's own figure, once, for the
 * config's `aimApart`.
 *
 * Shown exactly as made: nothing of the soldiers' kit goes on it.
 */
import { cameoStance, cameoFlashing, waveArm, handsOf, rifleFrom, turnAt } from './cameo.min.js';
import { glowTexture } from './effects.min.js';
import { ARM_POSES } from '../../shared/js/crowd-1.0.0.min.js';
import { handOf, fistGeometry, gripPoint, FIST } from '../../shared/js/hands-1.0.0.min.js';
import { HAND } from '../../shared/js/people-1.0.0.min.js';

const SIDES = ['right', 'left'];

/**
 * The avatar `figure` (the shared cameo part's: `{ group, arms, setPose,
 * avatar }`) standing at `spot` (cameo.js cameoSpot) under `parent`.
 * `sync(moment, { calm, turn })` is told the line's moment (soldiers.js
 * momentOf, with `greet` while a run is on and `calm`), and how far it has
 * turned toward a titan as the soldiers do (`turn`, radians from square to
 * the field: soldiers.js turnFor), from which its greeting and its win turn
 * to the gun; `reset()` is a new run.
 */
export function createCameoView(parent, config, figure, spot) {
    const S = config.world.soldiers;
    const C = S.cameo;
    const { lead, carry } = handsOf(figure.avatar && figure.avatar.handedness);

    const holder = new THREE.Group();
    holder.name = 'cameo';
    holder.position.set(spot.x, spot.y, spot.z);
    holder.rotation.y = spot.ry;
    holder.add(figure.group);
    parent.add(holder);

    // EACH HAND A FIST round the rifle, and where the rifle passes through
    // it, in the hand's own frame. The leading hand opens (its own shape)
    // for the wave.
    const hands = {};
    for (const side of SIDES) {
        const mesh = handOf(figure, side);
        if (!mesh || !mesh.userData) continue;
        const unit = (mesh.userData.handUnit || HAND.unit) * FIST.scale;
        const own = mesh.geometry;
        const fist = fistGeometry(unit, side === 'left' ? -1 : 1);
        mesh.geometry = fist;
        mesh.userData.shape = 'fist';
        hands[side] = { mesh, own, fist, grip: gripPoint(unit), at: new THREE.Vector3() };
    }

    /** Both fists' grips in the world now, or null without hands. */
    function grips() {
        if (!hands.right || !hands.left) return null;
        holder.updateMatrixWorld(true);
        const out = {};
        for (const side of SIDES) {
            const hand = hands[side];
            hand.at.copy(hand.grip);
            hand.mesh.localToWorld(hand.at);
            out[side] = [hand.at.x, hand.at.y, hand.at.z];
        }
        return out;
    }

    const both = (angles) => ({ right: angles, left: angles });
    const aimWith = (z) => both({ x: S.aim.x, z, fore: S.aim.fore, twist: 0 });

    /** How far the left fist is to the figure's own left of the right one
     *  (its own x): below nothing, the arms have crossed. */
    const local = new THREE.Vector3();
    function across(at) {
        local.set(at.left[0], at.left[1], at.left[2]);
        holder.worldToLocal(local);
        const left = local.x;
        local.set(at.right[0], at.right[1], at.right[2]);
        holder.worldToLocal(local);
        return left - local.x;
    }

    /**
     * THE AIM FOR THIS BUILD: the arms' inward swing that brings the two
     * fists `aimApart` apart, searched across `aimSearch`, NEVER CROSSED (a
     * slight avatar's arms swung far enough in meet 20 centimeters apart the
     * wrong way round, each fist on the other's side). The soldiers' own
     * swing where nothing can be measured.
     */
    function solveAim() {
        const [lo, hi] = C.aimSearch;
        const steps = 32;
        let best = S.aim.z;
        let bestOff = Infinity;
        let seen = [Infinity, -Infinity];
        for (let i = 0; i <= steps; i++) {
            const z = lo + ((hi - lo) * i) / steps;
            figure.setPose(aimWith(z));
            const at = grips();
            if (!at) break;
            const apart = Math.hypot(at.right[0] - at.left[0], at.right[1] - at.left[1], at.right[2] - at.left[2]);
            if (!Number.isFinite(apart) || !(across(at) > 0)) continue;
            seen = [Math.min(seen[0], apart), Math.max(seen[1], apart)];
            const off = Math.abs(apart - C.aimApart);
            if (off < bestOff) {
                bestOff = off;
                best = z;
            }
        }
        // Nothing measured, or nothing that moved: the soldiers' own.
        return seen[1] - seen[0] > 1e-6 ? best : S.aim.z;
    }
    const aimZ = solveAim();

    /** The arms for a stance, the figure's own right and left. */
    function armsFor(stance) {
        const rest = { ...C.rest };
        switch (stance.pose) {
            case 'aim': return aimWith(aimZ);
            case 'hold':
            case 'holdLow': return both({ ...ARM_POSES[stance.pose], twist: 0 });
            case 'wave': return { [lead]: waveArm(stance.wave, C.greet.wave, C), [carry]: rest };
            default: return both(rest);
        }
    }

    // Its rifle, and the flash at its muzzle.
    const rifle = new THREE.Mesh(
        new THREE.BoxGeometry(S.rifle.size[0], S.rifle.size[1], S.rifle.size[2]),
        new THREE.MeshLambertMaterial({ color: S.rifle.color, flatShading: true })
    );
    rifle.name = 'cameo-rifle';
    parent.add(rifle);
    const flashMaterial = new THREE.MeshBasicMaterial({
        color: S.fire.color, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    flashMaterial.userData.selfFog = true;
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flashMaterial);
    flash.name = 'cameo-flash';
    flash.renderOrder = 1000;
    flash.visible = false;
    flash.scale.setScalar(S.fire.size);
    parent.add(flash);

    const along = new THREE.Vector3(0, 0, 1);
    const way = new THREE.Vector3();
    // What was last drawn, so a frame in which it does not move writes
    // nothing, and what it is doing, for the suite.
    const drawn = { pose: null, hop: NaN, face: NaN, wave: null, turn: NaN };
    let laid = null;
    let firing = false;
    let turn = spot.ry;

    /** Pose the figure, turn it, and lay its rifle in its fists. `by` is
     *  how far the line has turned it toward a titan. */
    function draw(stance, by) {
        turn = turnAt(by ? { ...spot, ry: spot.ry + by } : spot, stance.face);
        holder.rotation.y = turn;
        holder.position.y = spot.y + stance.hop * S.brace.sink;
        figure.setPose(armsFor(stance));
        if (hands[lead]) {
            const open = stance.pose === 'wave';
            hands[lead].mesh.geometry = open ? hands[lead].own : hands[lead].fist;
            hands[lead].mesh.userData.shape = open ? 'open' : 'fist';
        }
        const at = grips();
        if (!at) return;
        laid = rifleFrom(at, stance.pose, turn, S, carry);
        rifle.position.set(laid.at[0], laid.at[1], laid.at[2]);
        rifle.quaternion.setFromUnitVectors(along, way.set(laid.axis[0], laid.axis[1], laid.axis[2]));
    }

    function sync(moment, { calm = false, turn: by = 0 } = {}) {
        const stance = cameoStance(spot, moment, S);
        if (stance.pose !== drawn.pose || stance.hop !== drawn.hop || stance.face !== drawn.face || stance.wave !== drawn.wave
            || !(Math.abs(by - drawn.turn) <= 0.002)) {
            drawn.pose = stance.pose;
            drawn.hop = stance.hop;
            drawn.face = stance.face;
            drawn.wave = stance.wave;
            drawn.turn = by;
            draw(stance, by);
        }
        firing = !calm && cameoFlashing(spot, stance, moment, S) && laid !== null;
        flash.visible = firing;
        if (firing) {
            const muzzle = laid.ends[1];
            flash.position.set(muzzle[0], muzzle[1], muzzle[2]);
            flash.rotation.y = turn;
        }
    }

    return {
        group: holder,
        figure,
        rifle,
        flash,
        spot,
        aimZ,
        sync,
        reset() {
            drawn.pose = null;
            firing = false;
            flash.visible = false;
        },
        /** The rifle as last laid (cameo.js rifleFrom), and both grips now. */
        rifleNow: () => laid,
        grips,
        state: () => ({
            pose: drawn.pose, face: drawn.face, waving: drawn.wave !== null, firing, lead, carry, turn,
            hands: Boolean(hands.right && hands.left)
        })
    };
}
