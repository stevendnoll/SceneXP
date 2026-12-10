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
 * A TITAN FALLING IS MET LIKE SOLDIERS MEET IT (Steve's QA, 2026-11-25:
 * the rifles floated above their hands in the cheer, and "the celebrations
 * are too uniform and they look kind of ridiculous - taking away from the
 * seriousness of the game"). So nobody jumps and nobody flings empty arms
 * up. Each soldier, on their own, each time (`reactionOf`): most keep
 * watching the field, some lower the rifle across the chest for a breath,
 * some raise it overhead in both hands, a few pump it two or three times,
 * each starting and stopping at a moment of their own. With another titan
 * near, most stay on their rifles and the rest are brief about it.
 *
 * A RIFLE IS PLACED FROM THE HANDS (`rifleAt`), never beside them: the
 * config's `grips` are where the figure's two hands are in each stance,
 * measured off the real figure (tests/titan-soldiers holds them to it), and
 * the rifle runs between them, or forward from them, or hangs from the
 * right one, and leans and rises with the figure.
 *
 * WHERE THEY STAND IS CHOSEN FOR THE EYE. The seat is 1.6 meters above the
 * berm's top, so the berm's own lip hides the ground out to 81 meters and
 * anything standing on the berm is in front of whatever is beyond it. So
 * the soldiers stand IN it: a firing trench cut along its forward edge,
 * hip deep, where the seat sees them from the thigh up, their rifles over
 * the sandbags, and where the top of a cheer is still under the knees of a
 * titan at the line. tests/titan-soldiers holds that for every soldier, as
 * angles from the eye.
 *
 * THE LINE TURNS TO WHAT IT FIGHTS (Steve, 2026-11-27: "when titans only
 * exist on the sides of the field, then it would be cool if the line of
 * soldiers would turn to face the titan(s) instead of just always
 * facing/shooting directly forward"). The neighboring guns and the
 * helicopters already turned to the nearest titan, and the soldiers were
 * the one part of the line that did not. Now each turns toward the titan
 * nearest to them (the one the line is told to watch first, as the guns
 * do: ambient.js gunTarget), as far as `turn.most` from where they stand
 * easy, and back again when the field is clear (`turnFor`). Each turns at
 * a pace of their own, easing in (`turnStep`), so the line ripples round
 * and does not swing as one. The view keeps how far each has turned.
 *
 * AND NO RIFLE GOES THROUGH ANYTHING (Steve's QA, 2026-11-27: "some of the
 * soldiers' guns are going through the sandbags - like directly through").
 * The trench was chest deep and its bags began at its edge, half a meter
 * high, so an aimed rifle ran straight through them. Now it is hip deep
 * and the bags lie a little beyond its far edge, so an aimed rifle rests
 * over them; a soldier ducking takes the rifle off the bags to the chest
 * (`stanceOf`); a second bag goes on the first only where no rifle reaches
 * (`trenchBags`); and the posts of the lining stand back in the wall.
 * tests/titan-soldiers lays every rifle in every stance against all of it.
 */

/** Wrap an angle into -pi..pi. */
function wrap(angle) {
    return Math.atan2(Math.sin(angle), Math.cos(angle));
}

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

/**
 * THE TRENCH'S LINING, as boxes `{ x, y, z, width, height, depth, color,
 * kind }` (world.js cuts the trench itself out of the berm, ridgeParts):
 * boards on the floor, courses of boards against the far wall with a gap
 * between each for the earth to show, posts standing in that wall a little
 * proud of the boards and a little over the ground, boards across each end,
 * and planks laid along the near edge, which is the edge the seat looks
 * over. `top` is the height of the berm's top.
 */
export function trenchParts(soldiers, top) {
    const T = soldiers.trench;
    const far = T.z - T.width / 2;
    const near = T.z + T.width / 2;
    const floor = top - T.depth;
    const out = [];
    const add = (kind, color, x, y, z, width, height, depth) => out.push({ kind, color, x, y, z, width, height, depth });
    for (const [from, to] of T.runs) {
        const middle = (from + to) / 2;
        const long = to - from;
        add('floor', T.floor, middle, floor + 0.02, T.z, long - T.board * 2, 0.04, T.width - T.board * 2);
        const course = T.depth / T.boards;
        for (let k = 0; k < T.boards; k++) {
            add('board', T.wood[k % T.wood.length], middle, floor + course * (k + 0.5), far + T.board / 2, long, course - 0.025, T.board);
        }
        for (const end of [from + T.board / 2, to - T.board / 2]) {
            add('end', T.wood[1 % T.wood.length], end, floor + T.depth / 2, T.z, T.board, T.depth, T.width);
        }
        const P = T.post;
        const posts = Math.max(1, Math.round(long / P.every));
        for (let i = 0; i < posts; i++) {
            const x = from + (long / posts) * (i + 0.5);
            add('post', P.color, x, floor + (T.depth + P.over) / 2, far + T.board + 0.02 - P.size / 2, P.size, T.depth + P.over, P.size);
        }
        add('edge', T.wood[2 % T.wood.length], middle, top + T.edge.thick / 2 - 0.01, near + T.edge.width / 2 - 0.06, long, T.edge.thick, T.edge.width);
    }
    return out;
}

/**
 * The sandbags along the trench's forward edge, `gap` beyond it: `{ x, y, z,
 * turn }` each, a row in front of every stretch. `top` is the height of the
 * ground they lie on. With `spots` (soldierSpots), a second bag on every
 * other one where it is `clear` of every soldier of the trench to either
 * side, so that no rifle reaches it; without, the one row.
 */
export function trenchBags(soldiers, top, spots = null) {
    const T = soldiers.trench;
    const z = T.z - T.width / 2 - T.gap - T.bag[2] / 2;
    const across = spots ? spots.filter((spot) => spot.group === 'trench').map((spot) => spot.x) : null;
    const out = [];
    for (const [from, to] of T.runs) {
        const count = Math.floor((to - from) / T.bag[0]);
        const each = (to - from) / count;
        for (let i = 0; i < count; i++) {
            const x = from + each * (i + 0.5);
            out.push({ x, y: top + T.bag[1] / 2, z, turn: i % 2 ? 0.08 : -0.06 });
            const up = x + each * 0.5;
            if (across && i % 2 === 0 && up < to - T.bag[0] / 2 && across.every((sx) => Math.abs(up - sx) > T.bag[0] / 2 + T.clear)) {
                out.push({ x: up, y: top + T.bag[1] * 1.5, z: z + 0.05, turn: 0.2 });
            }
        }
    }
    return out;
}

/**
 * Every soldier: `{ x, y, z, ry, spread, group, phase, pace, skin, rank }`.
 * `spread` is the soldier's own share of `ry`, the little that makes each
 * stand their own way (kept, in part, when they turn: `turnFor`). `y` is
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
        // Drawn first, as it always was, so everybody is who they were.
        const spread = (random() - 0.5) * 0.5;
        out.push({
            x, y, z, group,
            // A golden-ratio step from one soldier to the next, so those
            // lost first are scattered along the line and not side by side.
            rank: (out.length * 0.6180339887498949 + 0.31) % 1,
            // Facing down the field, each a little their own way.
            ry: Math.PI + spread - Math.atan2(x, 260) * 0.6,
            spread,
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
 * What the soldiers are told: `aiming` is whether a living titan is OUT of
 * the ground (main.js) and in reach of a rifle at all, so they open fire as
 * one starts to climb out (Steve's QA, 2026-11-25), and `braceAt` and `cheerAt` are when a foot last came
 * down near the line and when a titan last fell (or -Infinity).
 */
export function momentOf({ time, titans = [], braceAt = -Infinity, cheerAt = -Infinity, won = false }, soldiers) {
    return {
        time,
        aiming: titans.some((titan) => titan.living && titan.out && titan.range <= soldiers.aimFrom),
        braceAt,
        cheerAt,
        won
    };
}

/**
 * The titan a soldier turns to, of those they are told of (main.js: `{
 * living, out, range, chest, focus }`), or null: one the line is told to
 * watch first (`focus`, the Apex as it breaks ground), however near the
 * others are, and otherwise the nearest to the soldier, of those out of
 * the ground and in reach of a rifle. So with a titan on each flank the
 * line splits, each end to its own.
 */
export function targetOf(member, titans, soldiers) {
    let best = null;
    let nearest = Infinity;
    for (const titan of titans) {
        if (!titan.living || !titan.out || !titan.chest || !(titan.range <= soldiers.aimFrom)) continue;
        const far = Math.hypot(titan.chest[0] - member.x, titan.chest[2] - member.z);
        const first = Boolean(titan.focus) && !(best && best.focus);
        if (!best || first || (Boolean(titan.focus) === Boolean(best.focus) && far < nearest)) {
            best = titan;
            nearest = far;
        }
    }
    return best;
}

/**
 * How far a soldier would be turned from where they stand easy (`ry`),
 * radians, toward the titan they turn to (`targetOf`): squarely at it, but
 * for `turn.keep` of their own `spread`, so the rifles do not all meet in
 * one point, and never more than `turn.most` either way. None with nothing
 * to turn to.
 */
export function turnFor(member, titans, soldiers) {
    const target = targetOf(member, titans, soldiers);
    if (!target) return 0;
    const T = soldiers.turn;
    // A figure faces +z until it is turned: to face a bearing (from -z
    // round toward +x) it is turned by a half turn less that bearing.
    const bearing = Math.atan2(target.chest[0] - member.x, -(target.chest[2] - member.z));
    const by = wrap(Math.PI - bearing + (member.spread || 0) * T.keep - member.ry);
    return Math.max(-T.most, Math.min(T.most, by));
}

/** How quick a soldier is to turn, 0 to 1: their own, from their `phase`
 *  and `rank`, and unrelated to anything else about them. */
function quicknessOf(member) {
    return (member.phase * 7.31 + member.rank * 3.7) % 1;
}

const within = ([lo, hi], u) => lo + (hi - lo) * u;

/** How fast a soldier turns at most, radians a second: a pace of their
 *  own within `turn.rate`. */
export function turnRate(member, soldiers) {
    return within(soldiers.turn.rate, quicknessOf(member));
}

/**
 * A soldier's turn `dt` seconds on, from `now` toward `want` (both from
 * where they stand easy): easing in, a share of the way a second of their
 * own within `turn.ease` (the quicker of them both turn faster and settle
 * sooner, so even a small turn ripples along the line), and never faster
 * than their own `turnRate`.
 */
export function turnStep(now, want, dt, member, soldiers) {
    if (!(dt > 0)) return now;
    const gap = want - now;
    if (Math.abs(gap) < 1e-4) return want;
    const most = turnRate(member, soldiers) * dt;
    const eased = gap * (1 - Math.exp(-within(soldiers.turn.ease, quicknessOf(member)) * dt));
    return now + Math.max(-most, Math.min(most, eased));
}

/** Whether a footfall at `step` is near enough the gun to be felt. */
export function felt(step, soldiers) {
    return Math.hypot(step.x, step.z) <= soldiers.brace.range;
}

/**
 * A number from 0 to 1 that is the same for one soldier, one titan's fall
 * and one `salt`, and unrelated between them: what makes each soldier's
 * reaction their own, and different from one fall to the next. A hash, so
 * nothing here has a chance or a clock of its own.
 */
function rollOf(member, cheerAt, salt) {
    const x = Math.sin(member.phase * 127.1 + member.rank * 311.7 + cheerAt * 74.7 + salt * 19.31) * 43758.5453;
    return x - Math.floor(x);
}

/**
 * What a soldier does when a titan falls: `{ kind, delay, length }`. `kind`
 * is 'watch' (no change: still on the field), 'ease' (the rifle across the
 * chest, a breath), 'raise' (held overhead in both hands) or 'pump' (pumped
 * overhead), drawn by the config's shares; `delay` and `length` are seconds
 * of their own. With a titan near enough to aim at (`moment.aiming`), the
 * config's `busy.watch` of them keep watching, and the rest are briefer.
 */
export function reactionOf(member, moment, soldiers) {
    // THE LINE HAS HELD (TASKS T9b): more of them join in, for longer, each
    // still in their own way (`cheer.won`).
    const C = moment.won ? { ...soldiers.cheer, ...soldiers.cheer.won } : soldiers.cheer;
    const busy = Boolean(moment.aiming) && !moment.won;
    const pick = (list, u) => {
        const total = list.reduce((sum, [, w]) => sum + w, 0);
        let left = u * total;
        for (const [kind, w] of list) {
            left -= w;
            if (left < 0) return kind;
        }
        return list[list.length - 1][0];
    };
    let u = rollOf(member, moment.cheerAt, 1);
    let kind;
    if (busy) {
        if (u < C.busy.watch) kind = 'watch';
        else kind = pick(C.kinds.filter(([k]) => k !== 'watch'), (u - C.busy.watch) / (1 - C.busy.watch));
    } else {
        kind = pick(C.kinds, u);
    }
    const span = ([lo, hi], v) => lo + (hi - lo) * v;
    return {
        kind,
        delay: span(C.delay, rollOf(member, moment.cheerAt, 2)),
        length: span(C.length, rollOf(member, moment.cheerAt, 3)) * (busy ? C.busy.length : 1)
    };
}

/**
 * How a soldier stands at a moment: `{ pose, hop, lean }` for the crowd
 * part. A titan falling has each react in their own way for a while
 * (`reactionOf`), the rifle always in both hands and their feet on the
 * ground. A foot coming down near has them duck (`hop` below zero), an
 * aimed rifle brought in to the chest.
 * Otherwise they aim if there is something to aim at, and stand easy if
 * there is not.
 */
export function stanceOf(member, moment, soldiers) {
    const C = moment.won ? { ...soldiers.cheer, ...soldiers.cheer.won } : soldiers.cheer;
    const since = moment.time - moment.cheerAt;
    if (since >= 0 && since < C.seconds) {
        const reaction = reactionOf(member, moment, soldiers);
        const into = since - reaction.delay;
        if (reaction.kind !== 'watch' && into >= 0 && into < reaction.length) {
            if (reaction.kind === 'ease') return { pose: 'holdLow', hop: 0, lean: 0 };
            if (reaction.kind === 'raise') return { pose: 'hold', hop: 0, lean: 0 };
            // Pumped: up first, and down on the last beat.
            const beat = Math.floor(into * C.pump * 2);
            const last = Math.floor(reaction.length * C.pump * 2 - 1e-9);
            return { pose: beat % 2 === 0 && beat < last ? 'hold' : 'holdLow', hop: 0, lean: 0 };
        }
    }
    const pose = moment.aiming ? 'aim' : 'down';
    const braced = moment.time - moment.braceAt - member.phase * 0.12;
    if (braced >= 0 && braced < soldiers.brace.seconds) {
        // Down fast, and up again more slowly. An aimed rifle comes off the
        // bags to the chest as they go (Steve's QA, 2026-11-27), or its
        // barrel would go down through them.
        const u = braced / soldiers.brace.seconds;
        const dip = u < 0.25 ? u / 0.25 : 1 - (u - 0.25) / 0.75;
        return { pose: pose === 'aim' ? 'holdLow' : pose, hop: -dip, lean: 0 };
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
 * Where a soldier's rifle is in a stance, FROM THE HANDS: `{ at, axis, ends
 * }`, its middle `[x, y, z]` in the world, the unit way it points, and its
 * two ends. The config's `grips[pose]` are the figure's two hands (right,
 * then left) from the soles, facing +z, and `rifle[pose].by` says how they
 * hold it: 'both' along the line of sight (`along` meters ahead of the
 * hands, tipped up `pitch`), 'right' in the right hand alone (the same two
 * numbers), or 'across' the body from the right hand to the left. Then the
 * figure's own lean (a sway from the feet about its forward axis), its
 * turn and its hop, as the crowd part moves the figure.
 */
export function rifleAt(member, stance, soldiers) {
    const pose = soldiers.grips[stance.pose] ? stance.pose : 'down';
    const [right, left] = soldiers.grips[pose];
    const hold = soldiers.rifle[pose];
    let at;
    let axis;
    if (hold.by === 'across') {
        at = [(right[0] + left[0]) / 2, (right[1] + left[1]) / 2, (right[2] + left[2]) / 2];
        const d = [left[0] - right[0], left[1] - right[1], left[2] - right[2]];
        const n = Math.hypot(d[0], d[1], d[2]);
        axis = [d[0] / n, d[1] / n, d[2] / n];
    } else {
        const from = hold.by === 'right' ? right : [(right[0] + left[0]) / 2, (right[1] + left[1]) / 2, (right[2] + left[2]) / 2];
        axis = [0, Math.sin(hold.pitch), Math.cos(hold.pitch)];
        at = [from[0] + axis[0] * hold.along, from[1] + axis[1] * hold.along, from[2] + axis[2] * hold.along];
    }
    // The figure's lean, about its own forward axis, then its turn.
    const lean = stance.lean || 0;
    const sway = (p) => [p[0] * Math.cos(lean) - p[1] * Math.sin(lean), p[0] * Math.sin(lean) + p[1] * Math.cos(lean), p[2]];
    const c = Math.cos(member.ry);
    const s = Math.sin(member.ry);
    const turn = (p) => [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
    const lift = (stance.hop || 0) * soldiers.brace.sink;
    const local = turn(sway(at));
    const world = [member.x + local[0], member.y + local[1] + lift, member.z + local[2]];
    const way = turn(sway(axis));
    const half = soldiers.rifle.size[2] / 2;
    return {
        at: world,
        axis: way,
        ends: [
            [world[0] - way[0] * half, world[1] - way[1] * half, world[2] - way[2] * half],
            [world[0] + way[0] * half, world[1] + way[1] * half, world[2] + way[2] * half]
        ]
    };
}

/** Where the muzzle of a rifle is: its far end, the way it points. */
export function muzzleOf(rifle) {
    return rifle.ends[1];
}
