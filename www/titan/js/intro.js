// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * intro.js - the opening cinematic, as a timeline (TASKS T9a, PRD 14.1).
 *
 * ENTIRELY PURE: a function from the opening's seconds to a camera, what
 * the captions say, how far up the gun has come, and which beat it is in.
 * main.js puts the camera where this says and moves nothing else by it.
 * Everything seen is the game's own, on its own clocks: the other fight's
 * titan climbing out among the towers (farfight.js), the transport every
 * run sends (ambient.js), the line, the bay and the wheel. The only thing
 * the opening adds is two towers coming down (skyline.js `openingTowers`).
 *
 * FOUR BEATS, about twelve and a half seconds:
 *
 *   the city falls      a long lens from over the left bay, on the other
 *                       fight's titan climbing out among the towers and
 *                       two towers coming down behind it
 *   the last flight     the transport every run sends passes low across
 *                       the same shot, in front of the city, climbing away
 *   the push in         across the bay and down behind the berm into the
 *                       gunner's seat, the gun coming up as it settles
 *   the tremor          from the seat, up the runway: the seat shudders
 *                       and dust lifts far out where the first titan comes
 *
 * IT ENDS EXACTLY ON THE FIRST FRAME OF PLAY. The last key is the seat,
 * aimed straight up the runway (yaw 0, pitch 0) through the game's own
 * lens, and the camera arrives there at rest (`stop`), so the briefing card
 * comes up over a frame that does not move when the run begins. THE LENS IS
 * A ZOOM ON THE GAME'S OWN (stage.js `zoomedFov(fovFor(aspect), zoom)`), so
 * "the game's lens" is zoom 1 on every shape of screen, and a phone held
 * upright gets the same join as a wide desktop.
 *
 * THE PATH IS ONE CURVE THROUGH ITS KEYS, timed by the keys' own seconds:
 * each point's tangent is the chord between its neighbors divided by the
 * time between them (a Catmull-Rom spline in time), so the camera never
 * stops at a key unless the key says `stop`, and the first and last keys
 * are always arrived at, or left, from rest.
 *
 * AWAY FROM THE SEAT the near and far planes are the opening's own
 * (`near`, `far`): the ridges stand nearly 2,900 m from the seat, beyond
 * the game's far plane from anywhere else, and the near plane is pushed
 * out so the depth buffer still separates the runway's paint from the
 * runway. `away` is how much of that applies, by distance from the seat.
 */

const smooth = (u) => {
    const t = Math.max(0, Math.min(1, u));
    return t * t * (3 - 2 * t);
};

/** The beat `t` seconds in: the last whose `from` it has reached. */
export function beatAt(t, intro) {
    let name = intro.beats[0].name;
    for (const beat of intro.beats) if (t >= beat.from) name = beat.name;
    return name;
}

/** Each key's tangent for one channel (`pick` reads it off a key): the
 *  chord between its neighbors over the time between them, or none at an
 *  end or at a key that says `stop`. */
function tangents(keys, pick) {
    return keys.map((key, i) => {
        const here = pick(key);
        if (key.stop || i === 0 || i === keys.length - 1) return here.map(() => 0);
        const before = pick(keys[i - 1]);
        const after = pick(keys[i + 1]);
        const span = keys[i + 1].t - keys[i - 1].t;
        return here.map((_, k) => (after[k] - before[k]) / span);
    });
}

/**
 * One channel of the path at `t`: `pick(key)` is that channel at a key, as
 * a list of numbers. Before the first key it is the first, and after the
 * last the last, exactly.
 */
export function curveAt(keys, t, pick) {
    const last = keys.length - 1;
    if (t <= keys[0].t) return pick(keys[0]).slice();
    if (t >= keys[last].t) return pick(keys[last]).slice();
    let i = 0;
    while (i < last - 1 && t >= keys[i + 1].t) i++;
    const a = keys[i];
    const b = keys[i + 1];
    const h = b.t - a.t;
    const s = (t - a.t) / h;
    const m = tangents(keys, pick);
    const pa = pick(a);
    const pb = pick(b);
    // HELD: two keys alike, left and arrived at from rest, are that place
    // exactly. (The blend of a number with itself is not always the
    // number, to the last bit, and the seat must be the seat.)
    const still = (list) => list.every((v) => v === 0);
    if (still(m[i]) && still(m[i + 1]) && pa.every((v, k) => v === pb[k])) return pa.slice();
    const s2 = s * s;
    const s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1;
    const h10 = s3 - 2 * s2 + s;
    const h01 = -2 * s3 + 3 * s2;
    const h11 = s3 - s2;
    return pa.map((v, k) => h00 * v + h10 * h * m[i][k] + h01 * pb[k] + h11 * h * m[i + 1][k]);
}

/** How far a caption has come in at `t`: 0 to 1, in and out by its fade
 *  (and nothing before `from` or after `to`, where the ease is held at 0). */
export function captionAmount(caption, t) {
    return Math.min(smooth((t - caption.from) / caption.fade), smooth((caption.to - t) / caption.fade));
}

/** The yaw (to the right) and pitch (up) that aim from `eye` at `look`,
 *  as stage.js `aimCamera` takes them. */
export function aimAt(eye, look) {
    const dx = look[0] - eye[0];
    const dy = look[1] - eye[1];
    const dz = look[2] - eye[2];
    return { yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

/**
 * The opening `t` seconds in:
 *
 *   eye, look     where the camera is and the point it looks at, meters
 *   yaw, pitch    the same aim as stage.js `aimCamera` takes it
 *   zoom          the lens, as a zoom on the game's own (1 is the game's)
 *   near, far     the camera's planes, the opening's own while it is away
 *   away          0 at the seat, 1 once it is `away` meters from it
 *   beat          'city', 'flight', 'pushin' or 'tremor'
 *   captions      each caption's `{ text, amount }`, amount 0 to 1
 *   gun           how far up the gun has come, 0 to 1
 *   done          whether the opening is over
 */
export function introAt(t, config) {
    const I = config.intro;
    const lens = config.lens;
    const keys = I.keys;
    const eye = curveAt(keys, t, (key) => key.eye);
    const look = curveAt(keys, t, (key) => key.look);
    const [zoom] = curveAt(keys, t, (key) => [key.zoom]);
    const seat = [0, config.seat.eyeHeight, 0];
    const distance = Math.hypot(eye[0] - seat[0], eye[1] - seat[1], eye[2] - seat[2]);
    const away = smooth(distance / I.away);
    const { yaw, pitch } = aimAt(eye, look);
    return {
        t,
        eye,
        look,
        yaw,
        pitch,
        zoom,
        near: lens.near + (I.near - lens.near) * away,
        far: lens.far + (I.far - lens.far) * away,
        away,
        beat: beatAt(t, I),
        captions: I.captions.map((caption) => ({ text: caption.text, amount: captionAmount(caption, t) })),
        gun: smooth((t - I.gun[0]) / (I.gun[1] - I.gun[0])),
        done: t >= I.length
    };
}

/** Whether the seat shudders between `before` and `now` seconds in: once,
 *  as the opening's clock passes `intro.tremor`. */
export function tremorBetween(before, now, intro) {
    return before < intro.tremor && now >= intro.tremor;
}
