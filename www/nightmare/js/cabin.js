// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * cabin.js - the log cabin the walk begins in and ends in (2026-12-26). PURE:
 * no three.js and no DOM. cabinshape.js is what it looks like.
 *
 * Steve: "the camp fire itself doesn't really feel like a safe space at the
 * end. It doesn't feel like a 'base' or shelter. What if we replaced the camp
 * fire and tent with a log cabin? The user could start from just inside the
 * cabin's open door."
 *
 * ONE ROOM, ONE DOOR, AND THE FIRE DEAD AHEAD OF IT. So whoever stands in the
 * doorway looking out has the fire at their back, and whoever is running at it
 * through the fog has the fire to run to.
 *
 * IT NEVER MOVES AND IS SQUARE TO THE WORLD: the door faces -z, which is the
 * way every walk goes. That is what lets the two things below be a few lines
 * of arithmetic, in the rules and in the picture alike:
 *
 *   `throughDoor`  how much of the firelight reaches a point. All of it in the
 *                  room, and outside only what comes out of the open door, so
 *                  there is a path of light on the ground and dark to each
 *                  side of it. (The fire's lamp casts no shadows. Without this
 *                  it shone through the walls.)
 *   `indoors`      how much of a line of sight is inside the room, where there
 *                  is no fog (fog.js).
 *
 * NONE OF THE THREE COMES IN. `zone` is the ground they keep out of, as they
 * do a lantern's circle, until the run (homeward.js), and then they come to
 * the door. AND THEN THERE IS ONE INSIDE.
 *
 * Units are meters, and x and z are the woods'.
 */

/**
 * THE NUMBERS OF IT.
 *   half, front, back   the outside of the walls: so far to each side of the
 *           door, and where the wall with the door in it is, and the far one.
 *   wall    how thick, `high` how high at the eaves, and `ridge` at the top.
 *   door    `half` its width, and how `high`. It is hung on the inside, at
 *           `hinge`, and opens into the room.
 *   panes   the windows, each `side` the wall it is in (`front`, `left`,
 *           `right`), its middle `at` along that wall, and its size. (The
 *           top of each comes under a whole log, or one hangs down into it.)
 *   zone    the ground nobody else comes onto, round the middle of it.
 *   start   where they wake, facing out. `home` is the doorway, which is
 *           where they are going, and `safe` how far in they are home.
 *   lamp    where the fire's light is, and `hearth` where the fire is. The
 *           lamp is out in front of the stones, or they would be black.
 *   spill   where the light in the doorway seems to come from: the room, and
 *           not the fire at the far end of it.
 *   things  what cannot be walked through, `[x0, x1, z0, z1]` each. (The
 *           middle of the room is clear, from the door to the fire.)
 */
export const CABIN = Object.freeze({
    half: 2.6, front: 0.8, back: 5.6, wall: 0.24, high: 2.35, ridge: 3.75,
    door: { half: 0.53, high: 2.02 }, hinge: { x: -0.56, z: 1.12 },
    panes: [
        { side: 'front', at: 1.62, low: 1.08, wide: 0.66, tall: 0.55 },
        { side: 'left', at: 2.35, low: 1.08, wide: 0.7, tall: 0.62 },
        { side: 'right', at: 3.9, low: 1.08, wide: 0.7, tall: 0.62 }
    ],
    zone: { x: 0, z: 3.2, radius: 4.6 },
    start: { x: 0, z: 1.95 }, home: { x: 0, z: 0.85 }, safe: 1.3,
    lamp: { x: 0, y: 0.95, z: 4.5 }, hearth: { x: 0, y: 0.35, z: 4.98 },
    spill: { x: 0, y: 1.25, z: 2.7, soft: 0.13 },
    things: {
        chimney: [-1.02, 1.02, 4.66, 5.4], bed: [-2.4, -1.42, 3.15, 5.4], table: [1.6, 2.4, 2.2, 3.35], logs: [1.08, 1.9, 4.8, 5.4]
    }
});

/** The cabin as the woods have it (woods.js `woods.cabin`): its numbers, and
 *  everything solid in it as boxes on the ground, `[x0, x1, z0, z1]`. */
export function cabinOf(K = CABIN) {
    const { half, front, back, wall, door } = K;
    const walls = [
        [-half, -door.half, front, front + wall], [door.half, half, front, front + wall],
        [-half, half, back - wall, back], [-half, -half + wall, front, back], [half - wall, half, front, back]
    ];
    return { ...K, walls, solids: [...walls, ...Object.values(K.things)] };
}

/** Whether a ground point is in the cabin or its walls, or within `margin` of
 *  them. */
export function inCabin(x, z, cabin, margin = 0) {
    return Boolean(cabin) && Math.abs(x) < cabin.half + margin && z > cabin.front - margin && z < cabin.back + margin;
}

/** Whether somebody is inside: past the wall the door is in, by `safe`. */
export const isHome = (at, cabin) => Boolean(cabin) && at.z > cabin.safe && at.z < cabin.back && Math.abs(at.x) < cabin.half;

/** Whether there is room to stand somewhere IN THE ROOM: `margin` clear of its
 *  walls and of everything in it. */
export const isRoomIn = (x, z, cabin, margin = 0.3) => Boolean(cabin) && z > cabin.front && inCabin(x, z, cabin)
    && !cabin.solids.some(([x0, x1, z0, z1]) => x > x0 - margin && x < x1 + margin && z > z0 - margin && z < z1 + margin);

/** Whether a line on the ground goes through a box. */
function crosses(from, to, [x0, x1, z0, z1]) {
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    let [first, last] = [0, 1];
    for (const [at, by, low, high] of [[from.x, dx, x0, x1], [from.z, dz, z0, z1]]) {
        if (Math.abs(by) < 1e-9) {
            if (at < low || at > high) return false;
            continue;
        }
        const [a, b] = [(low - at) / by, (high - at) / by];
        first = Math.max(first, Math.min(a, b));
        last = Math.min(last, Math.max(a, b));
    }
    return first < last;
}

/** Whether a wall is between two points. (Nobody sees through a window: they
 *  are lit from one side.) */
export function cabinBlocks(from, to, cabin) {
    if (!cabin) return false;
    // (Most lines are nowhere near it.)
    if (from.z < cabin.front && to.z < cabin.front) return false;
    return cabin.walls.some((box) => crosses(from, to, box));
}

/** How far it is to a wall, looking `yaw` from inside or out, or `reach`. */
export function wallAt(from, yaw, cabin, reach) {
    if (!inCabin(from.x, from.z, cabin, reach)) return reach;
    // (Halved until it is found: a line this short is nothing to ask about.)
    const to = (range) => ({ x: from.x + Math.sin(yaw) * range, z: from.z - Math.cos(yaw) * range });
    if (!cabinBlocks(from, to(reach), cabin)) return reach;
    let [near, far] = [0, reach];
    for (let i = 0; i < 7; i++) {
        const middle = (near + far) / 2;
        if (cabinBlocks(from, to(middle), cabin)) far = middle;
        else near = middle;
    }
    return near;
}

/** A round body put out of whatever of the cabin it is in: along the walls
 *  and round what is in the room. */
export function outOfCabin(at, body, cabin) {
    if (!inCabin(at.x, at.z, cabin, body)) return at;
    for (const [x0, x1, z0, z1] of cabin.solids) {
        const near = { x: Math.max(x0, Math.min(x1, at.x)), z: Math.max(z0, Math.min(z1, at.z)) };
        const [dx, dz] = [at.x - near.x, at.z - near.z];
        const off = Math.hypot(dx, dz);
        if (off >= body) continue;
        if (off > 1e-6) {
            at.x = near.x + dx / off * body;
            at.z = near.z + dz / off * body;
            continue;
        }
        // (In the middle of it: out by the nearest side.)
        const [[, axis, to]] = [[at.x - x0, 'x', x0 - body], [x1 - at.x, 'x', x1 + body], [at.z - z0, 'z', z0 - body], [z1 - at.z, 'z', z1 + body]].sort((a, b) => a[0] - b[0]);
        at[axis] = to;
    }
    return at;
}

// ---- The light, and the fog ---------------------------------------------------------

const soft = (low, high, v) => {
    const t = Math.max(0, Math.min(1, (v - low) / (high - low)));
    return t * t * (3 - 2 * t);
};

/** The room as the light and the fog have it: to the middle of its walls, and
 *  the doorway is in it. */
const roomOf = ({ half, front, back, wall }) => ({ half: half - wall / 2, front: front + wall / 2, back: back - wall / 2 });

/** How much of the firelight gets to a point `{ x, y, z }`, 0 to 1. */
export function throughDoor(at, cabin) {
    if (!cabin) return 1;
    const R = roomOf(cabin);
    const { spill: S, door } = cabin;
    if (at.z >= R.front) return at.z <= R.back && Math.abs(at.x) <= R.half ? 1 : 0;
    const k = (S.z - R.front) / (S.z - at.z);
    const x = S.x + (at.x - S.x) * k;
    const y = S.y + (at.y - S.y) * k;
    return (1 - soft(door.half - S.soft, door.half + S.soft, Math.abs(x))) * (1 - soft(door.high - S.soft, door.high + S.soft, y));
}

/** Whether the sky is over a point: 0 in the room, and 1 out of it. (On the
 *  roof is out of it.) */
export function openSky(at, cabin) {
    if (!cabin) return 1;
    const R = roomOf(cabin);
    const under = cabin.ridge - Math.abs(at.x) * (cabin.ridge - cabin.high) / cabin.half;
    return at.z > R.front && at.z < R.back && Math.abs(at.x) < R.half && at.y < under ? 0 : 1;
}

/** How many meters of the line from one point to another are in the room. */
export function indoors(from, to, cabin) {
    if (!cabin) return 0;
    const R = roomOf(cabin);
    let [first, last] = [0, 1];
    for (const [a, b, low, high] of [[from.x, to.x, -R.half, R.half], [from.y, to.y, -1, cabin.ridge], [from.z, to.z, R.front, R.back]]) {
        const by = Math.abs(b - a) < 1e-6 ? 1e-6 : b - a;
        const [p, q] = [(low - a) / by, (high - a) / by];
        first = Math.max(first, Math.min(p, q));
        last = Math.min(last, Math.max(p, q));
    }
    return Math.max(0, last - first) * Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
}

const glsl = (value) => (Number.isInteger(value) ? `${value}.0` : String(Number(value.toFixed(4))));

/** The three of them again, for the graphics card, with the cabin's numbers in
 *  them (tests/nightmare-cabin holds each to the one above it). */
export function cabinShader(cabin) {
    const R = roomOf(cabin);
    const { spill: S, door } = cabin;
    return {
        // (Whether a point is in the room, which the lightning is not.)
        openSky: `float openSky( vec3 at ) {
	return at.z > ${glsl(R.front)} && at.z < ${glsl(R.back)} && abs( at.x ) < ${glsl(R.half)} && at.y < ${glsl(cabin.ridge)} - abs( at.x ) * ${glsl((cabin.ridge - cabin.high) / cabin.half)} ? 0.0 : 1.0;
}`,
        throughDoor: `float throughDoor( vec3 at ) {
	if ( at.z >= ${glsl(R.front)} ) return at.z <= ${glsl(R.back)} && abs( at.x ) <= ${glsl(R.half)} ? 1.0 : 0.0;
	float k = ${glsl(S.z - R.front)} / ( ${glsl(S.z)} - at.z );
	float x = ${glsl(S.x)} + ( at.x - ${glsl(S.x)} ) * k;
	float y = ${glsl(S.y)} + ( at.y - ${glsl(S.y)} ) * k;
	return ( 1.0 - smoothstep( ${glsl(door.half - S.soft)}, ${glsl(door.half + S.soft)}, abs( x ) ) ) * ( 1.0 - smoothstep( ${glsl(door.high - S.soft)}, ${glsl(door.high + S.soft)}, y ) );
}`,
        indoors: `float indoors( vec3 from, vec3 to ) {
	vec3 by = to - from;
	by = mix( by, vec3( 1e-6 ), vec3( lessThan( abs( by ), vec3( 1e-6 ) ) ) );
	vec3 a = ( vec3( ${glsl(-R.half)}, -1.0, ${glsl(R.front)} ) - from ) / by;
	vec3 b = ( vec3( ${glsl(R.half)}, ${glsl(cabin.ridge)}, ${glsl(R.back)} ) - from ) / by;
	vec3 low = min( a, b );
	vec3 high = max( a, b );
	float first = max( 0.0, max( low.x, max( low.y, low.z ) ) );
	float last = min( 1.0, min( high.x, min( high.y, high.z ) ) );
	return max( 0.0, last - first ) * length( to - from );
}`
    };
}
