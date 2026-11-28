// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * raids.js - what the bombers do to the far city, as arithmetic (Steve,
 * 2026-11-27: "Some occasional large mushroom clouds in the distant
 * background behind the city"). raidview.js draws it.
 *
 * PURE. No THREE, no clock and no chance of its own: the bombs and the
 * clouds are on the setting's clock with the bombers (bombers.js), so the
 * same flight always lays the same stick, and a new run brings none back.
 *
 * CONVENTIONAL, NOT NUCLEAR, which is the shape of the brief and not its
 * letter: a real one that near would flatten the airfield and blind the
 * line, and its white flash is the large flash the comfort rules forbid.
 * So each flight that crosses the city lays a STICK of bombs across its far
 * side (`bombsOf`), and now and then the last of the leader's sets off a
 * FUEL DEPOT (`depotOf`): a fireball that swells and climbs into a mushroom
 * of black smoke, which hangs, leans downwind and thins away (`cloudAt`).
 *
 * IT DECIDES NOTHING. It is far beyond every lane and both of the other
 * fight's arenas, the rules never hear of it, and the gun cannot reach it.
 *
 * Distances are meters, times seconds, and a point is [x, y, z].
 */

import { seeded } from './stone.min.js';
import { flightOf } from './bombers.min.js';
import { cityGround } from './skyline.min.js';

const lerp = (a, b, u) => a + (b - a) * u;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (u) => {
    const t = clamp01(u);
    return t * t * (3 - 2 * t);
};

/**
 * The stick a flight lays: each bomb `{ k, plane, n, at, point, ground }`,
 * in the order they land. Each plane's `bombs`, `spacing` meters apart
 * along the ground under its own way (the leader's line, a wingman's beside
 * it), the first where its way crosses `start`; each lands `fall` seconds
 * after its plane is over it, and `point` is `lift` over the ground there,
 * where its bloom shows over the rooftops. None past the end of the way.
 */
export function bombsOf(flight, config) {
    const B = config.bombers;
    const R = config.raids;
    const out = [];
    if (!(flight.dir[2] < 0)) return out;
    const flat = Math.hypot(flight.dir[0], flight.dir[2]);
    const right = [-flight.dir[2] / flat, 0, flight.dir[0] / flat];
    // How far along its way (bombers.js planeAt's `s`) each is dropped.
    const first = (R.start - flight.from[2]) / flight.dir[2];
    const each = R.spacing / flat;
    for (let i = 0; i < B.count; i++) {
        const rank = Math.ceil(i / 2);
        const side = i === 0 ? 0 : (i % 2 ? -1 : 1);
        const back = rank * B.formation.back;
        const aside = side * rank * B.formation.aside;
        for (let n = 0; n < R.bombs; n++) {
            const s = first + n * each;
            if (s > flight.length) break;
            const x = flight.from[0] + flight.dir[0] * s + right[0] * aside;
            const z = flight.from[2] + flight.dir[2] * s + right[2] * aside;
            const ground = cityGround(x, z, config);
            out.push({ k: flight.k, plane: i, n, at: flight.at + (s + back) / B.speed + R.fall, point: [x, ground + R.lift, z], ground });
        }
    }
    return out.sort((a, b) => a.at - b.at);
}

/**
 * The fuel depot a flight sets off, or null: one flight in `depot.every`
 * (the `depot.on`th of them), `after` seconds after its leader's last bomb,
 * `beyond` meters further along its way: `{ k, at, point }`, `point` on the
 * ground.
 */
export function depotOf(flight, config) {
    const R = config.raids;
    if (flight.k % R.depot.every !== R.depot.on) return null;
    const lead = bombsOf(flight, config).filter((bomb) => bomb.plane === 0);
    if (!lead.length) return null;
    const last = lead[lead.length - 1];
    const flat = Math.hypot(flight.dir[0], flight.dir[2]);
    const x = last.point[0] + (flight.dir[0] / flat) * R.depot.beyond;
    const z = last.point[2] + (flight.dir[2] / flat) * R.depot.beyond;
    return { k: flight.k, at: last.at + R.depot.after, point: [x, cityGround(x, z, config), z] };
}

/** How long after a flight sets out anything of its raid can still show. */
export function raidLength(flight, config) {
    const B = config.bombers;
    const R = config.raids;
    const last = flight.at + (flight.length + Math.ceil((B.count - 1) / 2) * B.formation.back) / B.speed + R.fall + R.depot.after;
    return last - flight.at + Math.max(R.smoke.life, R.cloud.hold + R.cloud.fade);
}

/**
 * Every flight whose raid still shows at `time` (any of its stick's smoke,
 * or its depot's cloud), each `{ flight, bombs, depot }`, oldest first.
 * Flights are set out as bombers.js sets them out.
 */
export function raidsAt(time, config) {
    const B = config.bombers;
    const out = [];
    let at = B.first;
    for (let k = 0; k < 100000; k++) {
        if (k) at += lerp(B.every[0], B.every[1], seeded(B.seed + (k - 1) * 7919)());
        if (at > time) break;
        const flight = flightOf(k, B, at);
        if (time < flight.at + raidLength(flight, config)) out.push({ flight, bombs: bombsOf(flight, config), depot: depotOf(flight, config) });
    }
    return out;
}

/**
 * Puff `p` of a bomb's smoke `age` seconds after it landed: `{ point,
 * size, strength }`, or null before it lands or once it has gone. Each
 * climbs from the ground and swells, the later ones higher, leaning
 * downwind (`wind` 0 to 1, toward +x as everything else goes) and thinning
 * away over the last `fade` of its life.
 */
export function smokeAt(bomb, p, age, wind, S) {
    if (!(age >= 0) || age >= S.life) return null;
    const random = seeded(bomb.k * 7919 + bomb.plane * 131 + bomb.n * 17 + p * 3 + 1);
    const u = age / S.life;
    const share = (p + 1) / S.puffs;
    const size = lerp(S.size[0], S.size[1], Math.sqrt(u)) * (0.8 + 0.4 * random());
    const rise = S.rise * share * (1 - (1 - u) * (1 - u));
    const off = (random() - 0.5) * 24;
    return {
        point: [bomb.point[0] + off + wind * 3 * age * (0.4 + share), bomb.ground + size * 0.3 + rise, bomb.point[2] + off * 0.5],
        size,
        strength: S.strength * smooth(age / 0.8) * (1 - smooth((u - (1 - S.fade)) / S.fade))
    };
}

/** How many puffs of each part a cloud has, a phone's `thin` of them. */
export function cloudParts(C, thin = 1) {
    const of = (count) => Math.max(2, Math.round(count * thin));
    return { ring: of(C.ring), inner: of(C.inner), crown: of(C.crown), stem: of(C.stem), skirt: of(C.skirt) };
}

/**
 * A depot's cloud `age` seconds after it went up: `{ puffs, glows }`, each
 * `{ point, size, strength }` (a glow's `kind` 'ball' or 'fire', and none
 * shown at no strength), or null before or once it has thinned away.
 *
 * THE COLUMN SHOOTS UP to `height` over `rise` seconds, easing as it goes,
 * and THE CAP spreads at its top to `cap` across a little behind it: a ring
 * of puffs round its rim, more inside, and a crown over them. The stem
 * fills in under it as the column passes, and a skirt of dust spreads out
 * over the ground at its foot. All of it holds for `hold` seconds and thins
 * to nothing over `fade`, and the higher it is the further the wind (`wind`
 * 0 to 1) has carried it.
 *
 * THE FIREBALL rides up inside the cap, SWELLING IN over `glow.swell`
 * seconds (never switched on: the comfort rules' line between an
 * explosion and a flash) and cooling away by `glow.cool`; the fire at its
 * foot burns down over `glow.burn`. `calm` halves both.
 */
export function cloudAt(depot, age, wind, C, { thin = 1, calm = false } = {}) {
    if (!(age >= 0) || age >= C.hold + C.fade) return null;
    const random = seeded(depot.k * 104729 + 17);
    const parts = cloudParts(C, thin);
    const [x, ground, z] = depot.point;
    const grown = 1 - (1 - clamp01(age / C.rise)) ** 2;
    const top = C.height * grown;
    const spread = smooth(age / (C.rise * 1.5));
    const rim = (C.cap / 2) * (0.3 + 0.7 * spread);
    const thick = C.cap * 0.34;
    const capY = Math.max(thick * 0.4, top - thick * 0.5);
    const fade = 1 - smooth((age - C.hold) / C.fade);
    const lean = (y) => wind * C.lean * age * (y / C.height) ** 1.5;
    const puffs = [];
    const put = (dx, y, dz, size, strength) => {
        const at = Math.max(ground + size * 0.25, ground + y);
        puffs.push({ point: [x + dx + lean(at - ground), at, z + dz], size, strength: C.strength * fade * strength });
    };
    const puffSize = C.cap * 0.4 * (0.55 + 0.45 * spread);
    // The cap: the rim, the inside, and the crown over them.
    for (let j = 0; j < parts.ring; j++) {
        const a = (j / parts.ring) * Math.PI * 2 + (random() - 0.5) * 0.3;
        put(Math.cos(a) * rim, capY + (random() - 0.5) * thick * 0.3, Math.sin(a) * rim * 0.7, puffSize * (0.85 + 0.3 * random()), 1);
    }
    for (let j = 0; j < parts.inner; j++) {
        const a = (j / parts.inner) * Math.PI * 2 + random();
        put(Math.cos(a) * rim * 0.45, capY + thick * 0.12, Math.sin(a) * rim * 0.3, puffSize * 1.05, 1);
    }
    for (let j = 0; j < parts.crown; j++) {
        const a = (j / parts.crown) * Math.PI * 2 + random();
        put(Math.cos(a) * rim * 0.22, capY + thick * 0.42, Math.sin(a) * rim * 0.15, puffSize * 0.85, 1);
    }
    // The stem, filled in as the column passes each height, wider at its
    // foot and narrowest under the cap.
    for (let i = 0; i < parts.stem; i++) {
        const u = (i + 0.5) / parts.stem;
        const y = capY * u;
        const girth = C.cap * lerp(0.36, 0.21, u) * (0.6 + 0.4 * grown);
        put((random() - 0.5) * girth * 0.3, y, 0, girth, smooth((top - y) / 40));
    }
    // The skirt of dust over the ground at its foot.
    for (let i = 0; i < parts.skirt; i++) {
        const a = (i / parts.skirt) * Math.PI * 2 + random() * 0.5;
        const out = C.cap * 0.18 + C.cap * 0.32 * spread;
        put(Math.cos(a) * out, C.cap * 0.08, Math.sin(a) * out * 0.6, C.cap * 0.28, 0.8 * smooth(age / 2));
    }
    const strength = calm ? 0.5 : 1;
    const G = C.glow;
    const swelled = smooth(age / G.swell);
    const glows = [
        { kind: 'ball', point: [x + lean(capY), ground + capY, z], size: G.size * (0.6 + 0.6 * grown), strength: strength * swelled * (1 - smooth((age - G.swell) / (G.cool - G.swell))) },
        { kind: 'fire', point: [x, ground + G.fire * 0.35, z], size: G.fire, strength: strength * 0.6 * swelled * (1 - smooth(age / G.burn)) }
    ];
    return { puffs, glows };
}
