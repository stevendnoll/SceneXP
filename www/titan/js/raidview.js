// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * raidview.js - the bombers' raids on the far city, drawn (raids.js says
 * where and when): the bloom of each bomb over the rooftops and the smoke
 * it leaves, and now and then a fuel depot's fireball and the mushroom of
 * smoke it climbs into.
 *
 * TWO DRAWS FOR ALL OF IT. The smoke is one instanced mesh of soft squares
 * that take light away, as the city's own plumes are (backdropview.js), so
 * a raid's smoke is the same smoke as the city's and darkens whatever sky
 * is behind it. The blooms and the fireball are one of squares that add
 * light. Both face the seat, which never moves, and look after their own
 * fading (tests/titan-fog).
 *
 * NOTHING IS ADDED UP FRAME BY FRAME: every puff and bloom is where
 * raids.js says it is at the setting's clock, so a pause holds the smoke,
 * and a page opened late shows a raid as far through as it is.
 *
 * UNDER CALMER EFFECTS no bomb blooms (they still smoke, and are heard),
 * and the fireball is half as strong. A phone draws `cloud.thin` of a
 * cloud's puffs.
 *
 * FOR THE SOUND: each bomb as it lands and each depot as it goes up is put
 * in the outbox, for main.js to take (`takeHeard`): the bombs as far shells
 * coming down, the depot as the heaviest blast there is, both late and dull
 * from two kilometers off (sound.js).
 */

import { raidsAt, smokeAt, cloudAt, cloudParts } from './raids.min.js';
import { burstAt, billboardMatrix, glowTexture } from './effects.min.js';

// Two raids' worth: the one under way, and the last one's smoke thinning.
const RAIDS = 2;

/**
 * The raids in the scene. `sync({ time, wind, calm })`: `time` is the
 * setting's clock (the bombers'), `wind` 0 to 1. `show(on)` puts it away
 * while the fog is on, as the sky's things are.
 */
export function createRaidView(scene, config, { mobile = false } = {}) {
    const R = config.raids;
    const B = config.bombers;
    const thin = mobile ? R.cloud.thin : 1;
    const eye = [0, config.seat.eyeHeight, 0];
    const group = new THREE.Group();
    group.name = 'raids';

    const bombs = B.count * R.bombs;
    const parts = cloudParts(R.cloud, thin);
    const cloudPuffs = parts.ring + parts.inner + parts.crown + parts.stem + parts.skirt;
    const square = new THREE.PlaneGeometry(1, 1);

    const smokeMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true, blending: THREE.SubtractiveBlending,
        // three r186 draws a subtractive material only when it is premultiplied.
        premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    smokeMaterial.userData.selfFog = true;
    const smokeSize = RAIDS * (bombs * R.smoke.puffs + cloudPuffs);
    const smoke = new THREE.InstancedMesh(square, smokeMaterial, smokeSize);
    smoke.name = 'raid-smoke';
    smoke.frustumCulled = false;
    // With the city's smoke: after the sun, before anything that glows.
    smoke.renderOrder = 998;
    group.add(smoke);

    const glowMaterial = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    glowMaterial.userData.selfFog = true;
    const glowSize = RAIDS * (bombs + 2);
    const glow = new THREE.InstancedMesh(square, glowMaterial, glowSize);
    glow.name = 'raid-glow';
    glow.frustumCulled = false;
    glow.renderOrder = 1000;
    group.add(glow);

    const matrix = new THREE.Matrix4();
    const tint = new THREE.Color();
    const smokeColor = new THREE.Color(R.smoke.color);
    const cloudColor = new THREE.Color(R.cloud.color);
    const bloomColor = new THREE.Color(R.bloom.color);
    const fireColor = new THREE.Color(R.cloud.glow.color);
    for (let i = 0; i < smokeSize; i++) smoke.setColorAt(i, tint.setRGB(0, 0, 0));
    for (let i = 0; i < glowSize; i++) glow.setColorAt(i, tint.setRGB(0, 0, 0));
    scene.add(group);

    let heard = [];
    let last = null;
    let shown = { blooms: 0, puffs: 0, glows: 0, raids: 0, depots: 0 };

    function sync({ time, wind = 0, calm = false }) {
        const raids = raidsAt(time, config).slice(-RAIDS);
        let s = 0;
        let g = 0;
        let blooms = 0;
        let depots = 0;
        const lay = (mesh, n, point, size, color, strength) => {
            const numbers = strength > 0 ? billboardMatrix(point, eye, size) : null;
            if (!numbers) return false;
            mesh.setMatrixAt(n, matrix.fromArray(numbers));
            mesh.setColorAt(n, tint.copy(color).multiplyScalar(strength));
            return true;
        };
        for (const raid of raids) {
            for (const bomb of raid.bombs) {
                const age = time - bomb.at;
                // Heard as it lands, once: never a backlog for a page
                // opened, or a clock moved, past it.
                if (last !== null && bomb.at > last && bomb.at <= time) heard.push({ kind: 'shellfall', point: bomb.point.slice() });
                if (age < 0) continue;
                const bloom = calm ? null : burstAt(age, R.bloom);
                if (bloom && lay(glow, g, [bomb.point[0], bomb.point[1] + bloom.lift, bomb.point[2]], bloom.size, bloomColor, bloom.strength)) {
                    g += 1;
                    blooms += 1;
                }
                for (let p = 0; p < R.smoke.puffs; p++) {
                    const puff = smokeAt(bomb, p, age, wind, R.smoke);
                    if (puff && lay(smoke, s, puff.point, puff.size, smokeColor, puff.strength)) s += 1;
                }
            }
            const depot = raid.depot;
            if (!depot) continue;
            if (last !== null && depot.at > last && depot.at <= time) heard.push({ kind: 'depot', point: depot.point.slice() });
            const cloud = cloudAt(depot, time - depot.at, wind, R.cloud, { thin, calm });
            if (!cloud) continue;
            depots += 1;
            for (const puff of cloud.puffs) if (lay(smoke, s, puff.point, puff.size, cloudColor, puff.strength)) s += 1;
            for (const fire of cloud.glows) if (lay(glow, g, fire.point, fire.size, fireColor, fire.strength)) g += 1;
        }
        last = time;
        smoke.count = s;
        glow.count = g;
        smoke.instanceMatrix.needsUpdate = true;
        glow.instanceMatrix.needsUpdate = true;
        if (smoke.instanceColor) smoke.instanceColor.needsUpdate = true;
        if (glow.instanceColor) glow.instanceColor.needsUpdate = true;
        shown = { blooms, puffs: s, glows: g, raids: raids.length, depots };
    }

    return {
        group,
        smoke,
        glow,
        sync,
        show(on) {
            group.visible = Boolean(on);
        },
        /** The bombs that landed and the depots that went up since this
         *  was last asked, for the sound. */
        takeHeard() {
            const out = heard;
            heard = [];
            return out;
        },
        /** For the tests and `?stats`: what was drawn on the last frame. */
        state: () => ({ ...shown, shown: group.visible })
    };
}
