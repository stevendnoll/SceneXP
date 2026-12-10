// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * soldierview.js - the soldiers of the line, drawn (TASKS T6).
 *
 * THE SHARED CROWD PART DRAWS THEM: one figure baked and drawn instanced, so
 * forty soldiers cost about a dozen draw calls, each tinted and posed for
 * itself. soldiers.js says where each stands and how, and this file hands
 * the crowd part those answers, lays a rifle in each pair of hands (where
 * soldiers.js `rifleAt` puts it, from the figure's own hands), lights a
 * flash at a muzzle when its soldier fires, and dresses the trench they
 * stand in (world.js cuts it out of the berm): its lining of boards and
 * posts, and the sandbags beyond its forward edge.
 *
 * THEY TURN TO WHAT THEY FIGHT (Steve, 2026-11-27). soldiers.js says how far
 * each would turn (`turnFor`) and how far a moment brings them
 * (`turnStep`); this file keeps how far each has come, and the figure, its
 * rifle and its flash all turn with it (the crowd part's `turn`).
 *
 * A FLASH IS ADDED LIGHT that looks after its own fading, as every other
 * flash here does, and is off altogether under calmer effects. Everything
 * else takes scene fog.
 *
 * THE VISITOR'S OWN AVATAR, WHEN THERE IS ONE (TASKS T12). Handed `cameo`
 * (the figure the shared cameo part built, and `createCameoView`, imported
 * by main.js only then), the line leaves one soldier's place to it
 * (cameo.js cameoSpot), draws no figure, rifle or flash there, and tells
 * it the same moment it tells everybody else.
 */

import { buildCrowdParts, createCrowdView, ARM_POSES } from '../../shared/js/crowd-1.0.0.min.js';
import {
    soldierSpots, trenchBags, trenchParts, momentOf, felt, stanceOf, flashing, rifleAt, muzzleOf, standing, turnFor, turnStep
} from './soldiers.min.js';
import { cameoSpot, sameSpot } from './cameo.min.js';
import { glowTexture } from './effects.min.js';
import { lumpOf, stood } from './landmarkview.min.js';

// At ease, aiming, and the two grips a titan's fall is met with: the rifle
// raised overhead in both hands, and held across the chest. (The arms-up
// cheer is gone: Steve's QA, 2026-11-25. Its hands were too far apart to
// hold anything.)
const POSES = ['down', 'aim', 'hold', 'holdLow'];

/**
 * The soldiers in the scene. `sync({ time, titans, steps, fell, calm, lost,
 * won, greet })` is told the moment: the storm's clock, what the rules say
 * of each titan (`{ living, range }`), this frame's footfalls (`{ x, z }`),
 * whether a titan fell this frame, the share of the line that is gone (the
 * line takes losses as the emplacement does: ambient.js soldiersLost),
 * whether the line has held, and whether a run is on (for the avatar's
 * greeting). `reset()` is a new run. `cameo` is `{ figure,
 * createCameoView }`, or null for the line as it always was.
 */
export function createSoldierView(scene, config, { mobile = false, cameo = null } = {}) {
    const S = config.world.soldiers;
    // A phone draws the nearer half: the stretches of trench by the gun.
    const spots = soldierSpots(config).filter((spot) => !mobile || (spot.group === 'trench' && Math.abs(spot.x) <= S.phoneWithin));
    // The one place the visitor's avatar stands in, if it is here.
    const own = cameo ? cameoSpot(spots, S) : null;
    const skip = own ? spots.findIndex((spot) => sameSpot(spot, own.of)) : -1;
    const group = new THREE.Group();
    group.name = 'the-line';

    const parts = buildCrowdParts({
        scale: 1, poses: POSES, armPoses: { ...ARM_POSES, aim: S.aim }, hair: ['short'],
        figure: { role: 'soldier', handScale: 1.3 }
    });
    // How far each has turned from where they stand easy, radians, and the
    // storm's clock when that was last moved on (null: not yet this run).
    const turned = spots.map(() => 0);
    let movedAt = null;
    const crowd = createCrowdView({
        parts, poses: POSES, hopHeight: S.brace.sink, capacity: spots.length, name: 'soldiers',
        poseOf: (member, moment) => ({ ...stanceOf(member.spot, moment, S), turn: turned[member.index] })
    });
    /** A soldier as they face now: their spot, turned. */
    const facing = (i) => (turned[i] ? { ...spots[i], ry: spots[i].ry + turned[i] } : spots[i]);
    const members = spots.map((spot, index) => ({
        spot,
        index,
        look: { shirt: S.look.shirt, pants: S.look.pants, skin: spot.skin, hair: S.look.helmet, style: 'short', scale: 1 },
        at: { x: spot.x, y: spot.y, z: spot.z, ry: spot.ry }
    }));
    // Everybody but the one whose place the avatar has.
    const drawnHere = (i) => i !== skip;
    group.add(crowd.group);

    // A rifle each.
    const rifles = new THREE.InstancedMesh(
        new THREE.BoxGeometry(S.rifle.size[0], S.rifle.size[1], S.rifle.size[2]),
        new THREE.MeshLambertMaterial({ color: S.rifle.color, flatShading: true }), spots.length
    );
    rifles.name = 'soldier-rifles';
    rifles.frustumCulled = false;
    group.add(rifles);

    // And a flash for each muzzle.
    const flashMaterial = new THREE.MeshBasicMaterial({
        color: S.fire.color, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    flashMaterial.userData.selfFog = true;
    const flashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), flashMaterial, spots.length);
    flashes.name = 'soldier-flashes';
    flashes.frustumCulled = false;
    flashes.renderOrder = 1000;
    group.add(flashes);

    // The trench's lining (soldiers.js trenchParts), each part in its own
    // color, and the sandbags beyond its forward edge, a second course only
    // where no soldier's rifle reaches (every soldier's, a phone's too, so
    // the bags are the same on every screen).
    const T = S.trench;
    const top = config.world.ridge.top;
    const lining = trenchParts(S, top);
    const trench = stood(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), lining, 'trench');
    const tint = new THREE.Color();
    lining.forEach((part, i) => trench.setColorAt(i, tint.set(part.color)));
    if (trench.instanceColor) trench.instanceColor.needsUpdate = true;
    group.add(trench);
    const bags = stood(
        lumpOf(11, config.world.cap.lump),
        new THREE.MeshLambertMaterial({ color: T.sand, flatShading: true, vertexColors: true }),
        trenchBags(S, top, soldierSpots(config)).map((bag) => ({ ...bag, width: T.bag[0], height: T.bag[1], depth: T.bag[2] })),
        'trench-sandbags'
    );
    group.add(bags);
    scene.add(group);

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');
    // A rifle is built along +z, and turned to lie the way it points.
    const along = new THREE.Vector3(0, 0, 1);
    const way = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    const size = new THREE.Vector3();
    const gone = new THREE.Matrix4().makeScale(0, 0, 0);
    // What each soldier was last drawn as, so a frame in which nobody moves
    // writes nothing.
    const drawn = spots.map(() => ({ pose: null, hop: NaN, lean: NaN, turn: NaN, lit: null }));
    let braceAt = -Infinity;
    let cheerAt = -Infinity;
    let firing = 0;
    let moment = momentOf({ time: 0 }, S);
    // The share of the line that is gone, as last drawn.
    let gone_ = 0;

    /** Take those who are lost off the line, or put everybody back. */
    function muster(lost) {
        if (lost === gone_) return;
        gone_ = lost;
        crowd.set(members.filter((member, i) => drawnHere(i) && standing(member.spot, lost)), moment);
        spots.forEach((spot, i) => {
            if (drawnHere(i) && standing(spot, lost)) {
                // Drawn afresh by the next frame.
                drawn[i].pose = null;
                drawn[i].hop = NaN;
                return;
            }
            rifles.setMatrixAt(i, gone);
            flashes.setMatrixAt(i, gone);
            drawn[i].lit = false;
        });
        rifles.instanceMatrix.needsUpdate = true;
        flashes.instanceMatrix.needsUpdate = true;
    }

    function draw(calm) {
        let moved = false;
        let lit = false;
        firing = 0;
        spots.forEach((spot, i) => {
            if (!drawnHere(i) || !standing(spot, gone_)) return;
            const stance = stanceOf(spot, moment, S);
            const was = drawn[i];
            const flash = !calm && flashing(spot, moment, S);
            if (flash) firing += 1;
            const lean = stance.lean || 0;
            const now = facing(i);
            if (stance.pose !== was.pose || Math.abs(stance.hop - was.hop) > 0.01 || Number.isNaN(was.hop)
                || !(Math.abs(lean - was.lean) <= 0.002) || !(Math.abs(turned[i] - was.turn) <= 0.002)) {
                was.pose = stance.pose;
                was.hop = stance.hop;
                was.lean = lean;
                was.turn = turned[i];
                const rifle = rifleAt(now, stance, S);
                position.set(rifle.at[0], rifle.at[1], rifle.at[2]);
                turn.setFromUnitVectors(along, way.set(rifle.axis[0], rifle.axis[1], rifle.axis[2]));
                rifles.setMatrixAt(i, matrix.compose(position, turn, one));
                moved = true;
            }
            // A flash turns with its soldier (and is laid afresh when they
            // have turned since it was lit).
            if (flash !== was.lit || (flash && was.turn !== was.litTurn)) {
                was.lit = flash;
                was.litTurn = was.turn;
                if (flash) {
                    const muzzle = muzzleOf(rifleAt(now, stance, S));
                    position.set(muzzle[0], muzzle[1], muzzle[2]);
                    // Square to the soldier's own way, which from the seat
                    // is near enough face on.
                    turn.setFromEuler(euler.set(0, now.ry, 0));
                    flashes.setMatrixAt(i, matrix.compose(position, turn, size.setScalar(S.fire.size)));
                } else {
                    flashes.setMatrixAt(i, gone);
                }
                lit = true;
            }
        });
        if (moved) rifles.instanceMatrix.needsUpdate = true;
        if (lit) flashes.instanceMatrix.needsUpdate = true;
        crowd.pose(moment);
    }

    // The avatar, in its place, and that place's rifle and flash put away.
    const cameoView = own && skip >= 0 ? cameo.createCameoView(group, config, cameo.figure, own.spot) : null;
    if (skip >= 0) {
        rifles.setMatrixAt(skip, gone);
        flashes.setMatrixAt(skip, gone);
    }
    let greet = false;
    let calm_ = true;
    // How far the avatar has turned, as the soldiers have (its own spot is
    // square to the field, so its turn is its own).
    let cameoTurned = 0;

    crowd.set(members.filter((member, i) => drawnHere(i)), moment);
    draw(true);
    if (cameoView) cameoView.sync({ ...moment, greet, calm: calm_ }, { calm: calm_ });

    return {
        group,
        crowd,
        rifles,
        flashes,
        bags,
        trench,
        spots,
        cameo: cameoView,
        sync({ time, titans = [], steps = [], fell = false, calm = false, lost = 0, won = false, greet: greeting = false }) {
            // Each turns toward their titan by as much as the time since
            // the last frame allows (none on the first of a run, or on a
            // clock that has stood still or gone back).
            const dt = movedAt === null ? 0 : Math.min(0.25, Math.max(0, time - movedAt));
            movedAt = time;
            for (let i = 0; i < spots.length; i++) turned[i] = turnStep(turned[i], turnFor(spots[i], titans, S), dt, spots[i], S);
            if (own) cameoTurned = turnStep(cameoTurned, turnFor(own.spot, titans, S), dt, own.spot, S);
            if (steps.some((step) => felt(step, S))) braceAt = time;
            if (fell) cheerAt = time;
            moment = momentOf({ time, titans, braceAt, cheerAt, won }, S);
            greet = greeting;
            calm_ = calm;
            muster(lost);
            draw(calm);
            if (cameoView) cameoView.sync({ ...moment, greet, calm }, { calm, turn: cameoTurned });
        },
        reset() {
            braceAt = -Infinity;
            cheerAt = -Infinity;
            moment = momentOf({ time: 0 }, S);
            greet = false;
            turned.fill(0);
            cameoTurned = 0;
            movedAt = null;
            muster(0);
            draw(true);
            if (cameoView) {
                cameoView.reset();
                cameoView.sync({ ...moment, greet, calm: true }, { calm: true });
            }
        },
        state: () => ({
            soldiers: spots.length - (skip >= 0 ? 1 : 0),
            standing: spots.filter((spot, i) => drawnHere(i) && standing(spot, gone_)).length,
            ready: crowd.ready, aiming: moment.aiming, firing,
            braced: moment.time - braceAt < S.brace.seconds,
            cheering: moment.time - cheerAt < (moment.won ? S.cheer.won.seconds : S.cheer.seconds), won: moment.won,
            // How far each has turned from where they stand easy, radians
            // (the avatar's place too, though the avatar is drawn apart).
            turned: turned.slice(), cameoTurned,
            cameo: cameoView ? cameoView.state() : null
        })
    };
}
