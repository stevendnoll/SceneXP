// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * soldiers.js - the people who hold the line, as arithmetic: where each
 * stands, how each stands at any moment, and when each fires.
 *
 * ENTIRELY PURE. No THREE, no DOM, no clock. soldierview.js draws the
 * answers through the shared crowd part.
 *
 * THEY DECIDE NOTHING (PRD 7.4). A soldier's round is a flash at a muzzle
 * and no more: it is never a round in the rules, and no titan is hurt by
 * it. Like the rest of the background they are TOLD what the rules say (how
 * near the nearest titan is, that a foot came down, that a titan fell) and
 * give nothing back. This file imports nothing, and tests/titan-soldiers
 * reads that.
 *
 * WHERE THEY STAND IS CHOSEN FOR THE EYE. The seat is 1.6 meters above the
 * berm's top, so the berm's own lip hides the ground out to 81 meters and
 * anything standing on the berm is in front of whatever is beyond it. So
 * the soldiers stand IN it: a firing trench along its forward edge, chest
 * deep, where the seat sees their backs, their rifles and their muzzles,
 * and where the top of a cheer is still under the knees of a titan at the
 * line. tests/titan-soldiers holds that for every soldier, as angles from
 * the eye.
 */

/** A small seeded source (mulberry32). */
function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** The trench as strips of dark ground: `{ x, z, width, length }` each. */
export function trenchStrips(soldiers) {
    const T = soldiers.trench;
    return T.runs.map(([from, to]) => ({ x: (from + to) / 2, z: T.z, width: to - from, length: T.width }));
}

/**
 * The sandbags along the trench's forward edge: `{ x, y, z, turn }` each, a
 * row in front of every stretch and a second course on every third bag.
 * `top` is the height of the ground they lie on.
 */
export function trenchBags(soldiers, top) {
    const T = soldiers.trench;
    const z = T.z - T.width / 2 - T.bag[2] / 2;
    const out = [];
    for (const [from, to] of T.runs) {
        const count = Math.floor((to - from) / T.bag[0]);
        const each = (to - from) / count;
        for (let i = 0; i < count; i++) {
            const x = from + each * (i + 0.5);
            out.push({ x, y: top + T.bag[1] / 2, z, turn: i % 2 ? 0.08 : -0.06 });
            if (i % 3 === 1) out.push({ x: x + each * 0.45, y: top + T.bag[1] * 1.5, z: z + 0.05, turn: 0.2 });
        }
    }
    return out;
}

/**
 * Every soldier: `{ x, y, z, ry, group, phase, pace, skin, rank }`. `y` is
 * where their soles are, which in the trench is under the ground. `ry` turns
 * a figure that faces +z to face the field. `phase` (0 to 1) is what keeps
 * any two from moving together, and `pace` is the seconds between their
 * shots. `rank` (0 to 1) is the order in which the line loses them
 * (`standing`), spread evenly along it. The same every time.
 */
export function soldierSpots(config) {
    const S = config.world.soldiers;
    const top = config.world.ridge.top;
    const random = seeded(S.seed);
    const out = [];
    const add = (x, y, z, group) => {
        out.push({
            x, y, z, group,
            // A golden-ratio step from one soldier to the next, so those
            // lost first are scattered along the line and not side by side.
            rank: (out.length * 0.6180339887498949 + 0.31) % 1,
            // Facing down the field, each a little their own way.
            ry: Math.PI + (random() - 0.5) * 0.5 - Math.atan2(x, 260) * 0.6,
            phase: random(),
            pace: S.fire.every[0] + (S.fire.every[1] - S.fire.every[0]) * random(),
            skin: S.look.skins[Math.floor(random() * S.look.skins.length)]
        });
    };
    // In the trench: spread along each stretch, nobody quite in line.
    for (const [from, to, men] of S.trench.runs) {
        const each = (to - from) / men;
        for (let i = 0; i < men; i++) {
            add(from + each * (i + 0.5) + (random() - 0.5) * each * 0.3, top - S.trench.depth, S.trench.z + (random() - 0.5) * 0.3, 'trench');
        }
    }
    // And two beside each neighboring gun, standing on the berm.
    for (const gun of config.ambient.guns.spots) {
        for (const [dx, dz] of S.crew) add(gun.x + dx, top, gun.z + dz, 'crew');
    }
    return out;
}

/**
 * Whether a soldier is still on the line when `lost` of it (a share, 0 to
 * 1) is gone: those of the lowest rank go first.
 */
export function standing(member, lost) {
    return member.rank >= lost;
}

/**
 * What the soldiers are told: `aiming` is whether a living titan is near
 * enough to shoot at, and `braceAt` and `cheerAt` are when a foot last came
 * down near the line and when a titan last fell (or -Infinity).
 */
export function momentOf({ time, titans = [], braceAt = -Infinity, cheerAt = -Infinity }, soldiers) {
    return {
        time,
        aiming: titans.some((titan) => titan.living && titan.range <= soldiers.aimFrom),
        braceAt,
        cheerAt
    };
}

/** Whether a footfall at `step` is near enough the gun to be felt. */
export function felt(step, soldiers) {
    return Math.hypot(step.x, step.z) <= soldiers.brace.range;
}

/**
 * How a soldier stands at a moment: `{ pose, hop, lean }` for the crowd
 * part. A titan falling has them cheer, arms up and off the ground. A foot
 * coming down near has them duck (`hop` below zero). Otherwise they aim if
 * there is something to aim at, and stand easy if there is not.
 */
export function stanceOf(member, moment, soldiers) {
    const cheered = moment.time - moment.cheerAt - member.phase * 0.5;
    if (cheered >= 0 && cheered < soldiers.cheer.seconds) {
        const beat = cheered * soldiers.cheer.rate * Math.PI * 2 + member.phase * 6;
        // Easing out over the last of it, so nobody stops in the air.
        const fade = Math.min(1, (soldiers.cheer.seconds - cheered) / 0.5);
        return { pose: 'up', hop: Math.abs(Math.sin(beat / 2)) * fade, lean: Math.sin(beat / 3) * 0.06 * fade };
    }
    const pose = moment.aiming ? 'aim' : 'down';
    const braced = moment.time - moment.braceAt - member.phase * 0.12;
    if (braced >= 0 && braced < soldiers.brace.seconds) {
        // Down fast, and up again more slowly.
        const u = braced / soldiers.brace.seconds;
        const dip = u < 0.25 ? u / 0.25 : 1 - (u - 0.25) / 0.75;
        return { pose, hop: -dip, lean: 0 };
    }
    return { pose, hop: 0, lean: 0 };
}

/**
 * How long ago a soldier last fired, in seconds, or null if they are not
 * firing: only while aiming, on their feet, and not cheering. Each fires at
 * a pace of their own, from a start of their own.
 */
export function firedAgo(member, moment, soldiers) {
    if (!moment.aiming) return null;
    const stance = stanceOf(member, moment, soldiers);
    if (stance.pose !== 'aim' || stance.hop !== 0) return null;
    const since = moment.time + member.phase * member.pace;
    return since - Math.floor(since / member.pace) * member.pace;
}

/** Whether a soldier's muzzle is flashing at a moment. */
export function flashing(member, moment, soldiers) {
    const ago = firedAgo(member, moment, soldiers);
    return ago !== null && ago < soldiers.fire.flash;
}

/**
 * Where a soldier's rifle is in a stance: its middle `[x, y, z]` in the
 * world, the way it points about y (`yaw`, the soldier's own), and how far
 * it is tipped up (`pitch`). `hop` is the stance's, in meters.
 */
export function rifleAt(member, stance, soldiers) {
    const hold = soldiers.rifle[stance.pose] || soldiers.rifle.down;
    const c = Math.cos(member.ry);
    const s = Math.sin(member.ry);
    const [x, y, z] = hold.at;
    return {
        at: [member.x + x * c + z * s, member.y + y + stance.hop * soldiers.brace.sink, member.z - x * s + z * c],
        yaw: member.ry,
        pitch: hold.pitch
    };
}

/** Where the muzzle of a rifle is: its far end. */
export function muzzleOf(rifle, soldiers) {
    const half = soldiers.rifle.size[2] / 2;
    const flat = Math.cos(rifle.pitch) * half;
    return [rifle.at[0] + Math.sin(rifle.yaw) * flat, rifle.at[1] + Math.sin(rifle.pitch) * half, rifle.at[2] + Math.cos(rifle.yaw) * flat];
}
