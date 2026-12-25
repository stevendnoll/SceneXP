// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * bodyview.js - the visitor, seen from outside (2026-12-24). They have none
 * on the walk itself, which is through their own eyes. On the trail camera
 * they are the one it is all happening to.
 *
 * Steve: "Since the game supports custom avatars, should we support a
 * 3rd-person mode ... Or maybe we just include the avatar view in the share
 * content?" THE SECOND, because a view from behind them would show what is
 * behind them, and not knowing that is the whole of the game.
 *
 * WHOEVER HAS SAVED AN AVATAR IS THAT AVATAR, exactly as made but for its
 * face, which has seen something. Whoever has not is the site's own. Both
 * are fetched only when there is a video to be made (the shared cameo part's
 * rule), from this site, and nothing about them goes anywhere.
 */
import { hasSavedAvatar } from '../../shared/js/cameo-1.0.0.min.js';

const DEG = Math.PI / 180;
/** Where the flashlight is held, from the ground under them: to the right,
 *  up, and out ahead. */
export const HELD = Object.freeze({ right: 0.24, up: 1.12, ahead: 0.44 });
const STRIDE = 27 * DEG;

const fetchAvatar = async () => {
    const [kit, figure] = await Promise.all([
        import('../../shared/js/avatar-1.0.0.min.js'), import('../../shared/js/avatar-figure-1.0.0.min.js')
    ]);
    return { kit, figure };
};

/** Where the flashlight is for somebody standing at `me`: `{ x, y, z }`. */
export function heldAt(me) {
    const [s, c] = [Math.sin(me.yaw), Math.cos(me.yaw)];
    return { x: me.x + c * HELD.right + s * HELD.ahead, y: HELD.up, z: me.z + s * HELD.right - c * HELD.ahead };
}

/**
 * How an arm of two bones reaches a place `ahead` of its shoulder and `down`
 * from it: `{ upper, fore }`, each a turn forward in radians, the elbow under
 * the line between. An arm that cannot reach is straight, and points at it.
 */
export function reachFor(ahead, down, upperLong, foreLong) {
    const far = Math.min(Math.hypot(ahead, down), (upperLong + foreLong) * 0.999);
    const way = Math.atan2(ahead, down);
    const corner = (a, b, c) => Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - c * c) / (2 * a * b))));
    const under = corner(upperLong, far, foreLong);
    return { upper: way - under, fore: Math.PI - corner(upperLong, foreLong, far) };
}

/**
 * The visitor in the scene, hidden. `ready()` fetches and builds them (once),
 * and is whether there is anybody. `show(me, W)` stands them as they stood,
 * `hide()` puts them away, and `own()` is whether it is an avatar of theirs.
 */
export function createBody(scene, { load = fetchAvatar, saved = hasSavedAvatar } = {}) {
    let figure = null;
    let asked = null;
    let own = false;
    const limbs = { legs: [], reach: null, hand: null };
    const spot = new THREE.Vector3();
    // The flashlight: a dark barrel and a lens that can be seen from in front.
    const torch = new THREE.Group();
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.018, 0.17, 10), new THREE.MeshLambertMaterial({ color: 0x2a2d31 }));
    barrel.rotation.x = Math.PI / 2;
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, side: THREE.DoubleSide }));
    lens.position.z = -0.09;
    torch.add(barrel, lens);
    torch.rotation.order = 'YXZ';
    torch.visible = false;
    scene.add(torch);

    async function build() {
        try {
            const { kit, figure: part } = await load();
            const store = kit.createAvatarStore();
            own = saved() && store.hasSaved();
            figure = part.createAvatar(own ? store.load() : kit.DEFAULT_AVATAR, { overrides: { mouth: 'surprised' } });
            figure.group.visible = false;
            // (Their own arm would be in the way of their own flashlight.)
            figure.group.traverse((node) => {
                if (node.isMesh) node.castShadow = false;
                if (node.userData && node.userData.isLeg) limbs.legs.push(node);
            });
            const arm = figure.arms.right;
            const fore = arm && arm.userData.forearm;
            if (fore) {
                let hand = null;
                fore.traverse((node) => { if (node.userData && node.userData.isHand) hand = node; });
                limbs.hand = hand;
                const [upperLong, foreLong] = [-fore.position.y, hand ? -hand.position.y : 0.26];
                limbs.reach = reachFor(HELD.ahead - 0.07, arm.position.y - HELD.up, upperLong, foreLong);
            }
            scene.add(figure.group);
            return true;
        } catch (e) {
            // (Nobody in the picture is a poorer picture, and still one.)
            figure = null;
            return false;
        }
    }

    return {
        ready: () => { asked = asked || build(); return asked; },
        own: () => own,
        show(ghost) {
            const { me, W } = ghost;
            const place = heldAt(me);
            torch.visible = true;
            torch.position.set(place.x, place.y, place.z);
            torch.rotation.set(me.pitch, -me.yaw, 0);
            lens.material.color.setScalar(ghost.torch.on ? 1 : 0.05);
            if (!figure) return;
            const { group } = figure;
            group.visible = true;
            const step = me.gone / W.me.stride * Math.PI;
            const going = Math.min(1, me.pace / W.me.pace);
            group.position.set(me.x, 0.055 + Math.abs(Math.sin(step)) * 0.02 * going, me.z);
            group.rotation.y = Math.PI - me.yaw;
            limbs.legs.forEach((leg) => { leg.rotation.x = (leg.userData.legSide < 0 ? 1 : -1) * Math.sin(step) * STRIDE * going; });
            const { reach } = limbs;
            figure.setPose({
                right: reach ? { z: 0.06, x: -reach.upper, fore: -reach.fore, twist: 0 } : { z: 0.1, x: -1, fore: 0, twist: 0 },
                left: { z: 0.17, x: 0.1 + Math.sin(step) * 0.5 * going, fore: -0.35 * going, twist: 0 }
            });
            // It lies in their open hand, wherever this one's hand has got to:
            // the avatars are not all one build.
            if (!limbs.hand) return;
            group.updateMatrixWorld(true);
            limbs.hand.getWorldPosition(spot);
            if (!Number.isFinite(spot.x) || Math.hypot(spot.x - place.x, spot.z - place.z) > 0.4) return;
            torch.position.set(spot.x + Math.sin(me.yaw) * 0.07, spot.y + 0.035, spot.z - Math.cos(me.yaw) * 0.07);
        },
        hide() {
            torch.visible = false;
            if (figure) figure.group.visible = false;
        },
        dispose() {
            if (figure) figure.dispose();
            figure = null;
        }
    };
}
