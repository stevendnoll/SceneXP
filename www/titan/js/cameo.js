// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * cameo.js - the visitor's own avatar in the line (TASKS T12), as arithmetic:
 * where it stands, how it stands at any moment, and where its rifle is.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. cameoview.js draws the answers
 * on the avatar's own figure (the shared cameo part builds it, and only when
 * one is saved).
 *
 * IT IS A SOLDIER OF THE LINE (Steve, 2026-11-27: "just putting the avatar in
 * the center of the line of NPC soldiers would be good enough for now"). It
 * takes the place of one soldier of the trench, keeps that soldier's own
 * phase and pace, and so aims, fires, ducks and reacts to a fall exactly as
 * soldiers.js says that soldier would. Like them it decides nothing: its
 * rounds are flashes. Two things are its own:
 *
 *   NEVER LOST. The line loses soldiers as the gun loses health (soldiers.js
 *   `standing`), and the visitor's own figure is never one of them.
 *
 *   IT TURNS TO THE GUN, twice. From the seat it is the back of a head, so at
 *   the start of every run it turns, waves, and turns back (`greetingOf`),
 *   and once the line has held it turns round to face the gun and celebrates
 *   (`winOf`), there to be seen as the win's camera pulls out behind it.
 *
 * ITS RIFLE IS LAID FROM ITS OWN HANDS (`rifleFrom`). An avatar is any of a
 * dozen builds, so the config's grips, measured off the crowd's one figure,
 * would leave a rifle floating beside a broad avatar's hands. The view
 * measures the drawn fists and hands them here.
 */
import { stanceOf, flashing } from './soldiers.min.js';

/** One soldier's spot is the same as another's when it stands in the same
 *  place, which is how the view finds it in a list a phone has thinned. */
export function sameSpot(a, b) {
    return Boolean(a && b) && a.x === b.x && a.z === b.z;
}

/**
 * Where the avatar stands, from every soldier's spot (soldiers.js
 * soldierSpots): `{ of, spot }`, `of` the soldier of the trench it stands in
 * for (the one nearest `cameo.near` across), and `spot` the avatar's own,
 * the same place, phase and pace, square to the field, and of a rank the
 * line's losses never reach.
 */
export function cameoSpot(spots, soldiers) {
    const near = soldiers.cameo.near;
    const trench = spots.filter((spot) => spot.group === 'trench');
    if (!trench.length) return null;
    const of = trench.reduce((best, spot) => (Math.abs(spot.x - near) < Math.abs(best.x - near) ? spot : best));
    return {
        of,
        spot: { ...of, ry: Math.PI, rank: 1 }
    };
}

/**
 * The turn that faces `spot` at the gun: a figure faces +z until it is
 * turned, and the seat is at the origin.
 */
export function facingGun(spot) {
    return Math.atan2(-spot.x, -spot.z);
}

/** The turn part way from facing the field (`share` 0) to facing the gun
 *  (1), the short way round. */
export function turnAt(spot, share) {
    const to = facingGun(spot);
    let by = to - spot.ry;
    by -= Math.PI * 2 * Math.round(by / (Math.PI * 2));
    return spot.ry + by * share;
}

const smooth = (u) => {
    const t = Math.min(1, Math.max(0, u));
    return t * t * (3 - 2 * t);
};

/**
 * THE GREETING, at the start of a run: `{ face, wave }`, `face` how far it
 * has turned to the gun (0 to 1), and `wave` seconds into its wave (null
 * when it is not waving), or null outside it. Only while a run is on
 * (`moment.greet`), and not under calmer effects.
 */
export function greetingOf(moment, cameo) {
    if (!moment.greet || moment.calm) return null;
    const G = cameo.greet;
    const into = moment.time - G.at;
    const length = G.turn * 2 + G.wave;
    if (!(into >= 0) || into >= length) return null;
    if (into < G.turn) return { face: smooth(into / G.turn), wave: null };
    if (into < G.turn + G.wave) return { face: 1, wave: into - G.turn };
    return { face: 1 - smooth((into - G.turn - G.wave) / G.turn), wave: null };
}

/** When the greeting is over, in seconds into a run. */
export function greetingEnds(cameo) {
    return cameo.greet.at + cameo.greet.turn * 2 + cameo.greet.wave;
}

/**
 * THE WIN, once the line has held: `{ face, pose }` from `won.at` seconds
 * after the last titan fell, or null before then. It turns round over
 * `turn`, pumps the rifle overhead for `seconds`, and then stands easy,
 * still facing the gun.
 */
export function winOf(moment, cameo) {
    if (!moment.won) return null;
    const W = cameo.won;
    const into = moment.time - moment.cheerAt - W.at;
    if (!(into >= 0)) return null;
    const face = smooth(into / W.turn);
    if (into < W.turn) return { face, pose: 'down' };
    const pumping = into - W.turn;
    if (pumping < W.seconds) {
        const beat = Math.floor(pumping * W.pump * 2);
        return { face, pose: beat % 2 === 0 ? 'hold' : 'holdLow' };
    }
    return { face, pose: 'down' };
}

/**
 * How the avatar stands at a moment: `{ pose, hop, lean, face, wave }`. The
 * line's own stance for its spot (soldiers.js stanceOf: at ease, aiming,
 * ducking, a fall's reaction), unless it is greeting the gun or celebrating
 * the win. `face` is 0 square to the field and 1 square to the gun; `wave`
 * is seconds into its wave, or null.
 */
export function cameoStance(spot, moment, soldiers) {
    const C = soldiers.cameo;
    const greeting = greetingOf(moment, C);
    if (greeting) return { pose: greeting.wave === null ? 'down' : 'wave', hop: 0, lean: 0, face: greeting.face, wave: greeting.wave };
    const win = winOf(moment, C);
    if (win) return { pose: win.pose, hop: 0, lean: 0, face: win.face, wave: null };
    const line = stanceOf(spot, moment, soldiers);
    return { pose: line.pose, hop: line.hop, lean: line.lean || 0, face: 0, wave: null };
}

/** Whether its muzzle is flashing: as its soldier's would, while it is
 *  square to the field and aiming. */
export function cameoFlashing(spot, stance, moment, soldiers) {
    return stance.face === 0 && stance.pose === 'aim' && stance.hop === 0 && flashing(spot, moment, soldiers);
}

/**
 * The leading arm's angles `t` seconds into a wave of `length` seconds,
 * from `rest` (`{ z, x, fore, twist }`, before the arm's side), as
 * avatar-figure's own wave: raised and swinging, the hand turned palm out,
 * up over the first `up` seconds and down over the last `down`.
 */
export function waveArm(t, length, cameo) {
    const W = cameo.waveArm;
    const rest = cameo.rest;
    const k = Math.min(smooth(t / W.up), 1 - smooth((t - (length - W.down)) / W.down));
    const mix = (a, b) => a + (b - a) * k;
    const swing = W.swing * Math.sin(t * Math.PI * 2 * W.rate) * k;
    return { z: mix(rest.z, W.z) + swing, x: mix(rest.x, W.x), fore: mix(rest.fore, W.fore), twist: mix(rest.twist, W.twist) };
}

/** Which hand leads (waves) and which carries the rifle at ease, by the
 *  avatar's handedness. */
export function handsOf(handedness) {
    return handedness === 'left' ? { lead: 'left', carry: 'right' } : { lead: 'right', carry: 'left' };
}

/**
 * Where the rifle is, laid FROM THE HANDS AS DRAWN: `{ at, axis, ends }`, as
 * soldiers.js rifleAt answers. `hands` is `{ right, left }`, each fist's grip
 * in the world (`[x, y, z]`); `turn` the way the figure faces; `carry` the
 * hand that holds it alone. Aiming it runs forward from between the two
 * hands, tipped up; overhead or at the chest it runs from hand to hand; at
 * ease, and while the other hand waves, it hangs forward from `carry`.
 */
export function rifleFrom(hands, pose, turn, soldiers, carry = 'left') {
    const { right, left } = hands;
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const facing = (p) => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
    const middle = [(right[0] + left[0]) / 2, (right[1] + left[1]) / 2, (right[2] + left[2]) / 2];
    let at;
    let axis;
    if (pose === 'hold' || pose === 'holdLow') {
        const d = [left[0] - right[0], left[1] - right[1], left[2] - right[2]];
        const n = Math.hypot(d[0], d[1], d[2]) || 1;
        axis = [d[0] / n, d[1] / n, d[2] / n];
        at = middle;
    } else {
        const hold = soldiers.rifle[pose === 'aim' ? 'aim' : 'down'];
        const from = pose === 'aim' ? middle : hands[carry];
        axis = facing([0, Math.sin(hold.pitch), Math.cos(hold.pitch)]);
        at = [from[0] + axis[0] * hold.along, from[1] + axis[1] * hold.along, from[2] + axis[2] * hold.along];
    }
    const half = soldiers.rifle.size[2] / 2;
    return {
        at,
        axis,
        ends: [
            [at[0] - axis[0] * half, at[1] - axis[1] * half, at[2] - axis[2] * half],
            [at[0] + axis[0] * half, at[1] + axis[1] * half, at[2] + axis[2] * half]
        ]
    };
}
