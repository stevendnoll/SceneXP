// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * thumbs.js - a phone's way through the woods: a stick under the left thumb, a
 * slider under the right one, and a lantern that lights because it is looked at.
 *
 * Steve, 2026-12-27: "the current controls are too difficult. What if we adopted
 * the dual joystick controls from scenes like www/interstate". It was one button
 * that walked, and only ever forward: nobody on a phone could back away from her
 * with the light still on her, which is most of what there is to do about her.
 *
 *   THE LEFT ONE WALKS, any way they like and as fast as it is pushed, and never
 *   slower than `crawl` of a walk. (The one with no eyes loses a walker whose
 *   steps are further apart than it listens for, so a thumb barely down would
 *   have been a way past it that no key has.)
 *
 *   THE RIGHT ONE TURNS, LEFT AND RIGHT AND NOTHING ELSE (Steve, 2026-12-28:
 *   "There's really no reason for a user to look up at the sky or down at the
 *   ground"). It was a second stick for a day. It is Earth Defense's throttle on
 *   its side, so what it does can be seen before it is touched, and it springs
 *   back when it is let go. GENTLE IN THE MIDDLE: here the view is the
 *   flashlight, and holding it on somebody is how they are stopped. The view
 *   itself stays level on a phone (look.js `level`).
 *
 *   A LANTERN LIGHTS WHILE IT IS LOOKED AT from as near as anybody else has to
 *   be, and takes as long. There is nothing to press. A phone held upright shows
 *   less to each side than a held key is allowed (walk.js `ready`), so this has
 *   a rule of its own: in the middle of the picture from side to side, whatever
 *   shape that is and however far it is zoomed. UP AND DOWN IS NOT ASKED, since
 *   nobody on a phone could do anything about it: zoomed in and right up against
 *   one, it is below the picture.
 *
 * The ring is the house's own (styles-1.0.0.css, `#joystick-zone`), the slider is
 * this scene's (css/experience.css, `.nm-turn`), and the listening began as Leaf
 * Blower's stick.js. A third scene to want this is the time to share it.
 *
 * PURE but for the three that begin with `create`: the rest is numbers in and
 * numbers out.
 */

const between = (value, least, most) => Math.max(least, Math.min(most, value));

/** Where a finger `dx`, `dy` pixels from the middle of the ring has the stick:
 *  `{ x, y }`, no further out than 1, which is `radius` pixels. Down is +y. */
export function stickAt(dx, dy, radius) {
    const far = Math.hypot(dx, dy);
    const k = far > radius ? 1 / far : 1 / radius;
    return { x: dx * k, y: dy * k };
}

/** How far from the middle of a slider its knob goes, in pixels: it is as wide as
 *  the slider is high, and stops in the round of either end. */
export const travelOf = ({ width, height }) => Math.max(1, (width - height) / 2);

/** How much of a push it is to be `far` from the middle, 0 to 1 of the way out,
 *  where `dead` of it is nothing. */
const pushOf = (far, dead) => between((far - dead) / (1 - dead), 0, 1);

/** What the stick asks of the feet, `{ forward, side }`, as walk.js has it. */
export function walkOf(stick, K) {
    const far = Math.hypot(stick.x, stick.y);
    const push = pushOf(far, K.dead);
    if (!push) return { forward: 0, side: 0 };
    const share = (K.crawl + (1 - K.crawl) * push) / far;
    return { forward: -stick.y * share || 0, side: stick.x * share };
}

/** What the slider asks of the view, -1 to 1 along it: radians a second, to the
 *  right. */
export function turnOf(slid, K) {
    return Math.sign(slid) * pushOf(Math.abs(slid), K.dead) ** K.curve * K.across || 0;
}

/**
 * Whether a lantern is being looked at: it is `aside` the middle of a picture that
 * goes `half` to each side of there, in radians. Once it is, it is let wander by
 * `K.keeps` before it is not (`already`), or a thumb that was not quite still
 * would stop and start it.
 */
export function isLookedAt(aside, half, K, already = false) {
    return Math.abs(aside) <= Math.min(K.gaze, half * K.middle) * (already ? K.keeps : 1);
}

const partOf = (zone, name) => (zone ? zone.querySelector(name) : null);

/**
 * One finger on `zone`, measured from the middle of `base` in it: `moved(dx, dy,
 * box)` in pixels as it goes, and with nothing in both when it has gone. A finger
 * that comes down while another is thought to be there has it (a browser does not
 * always say that one has gone, and it would be stuck). Returns `{ reset() }`.
 */
function createFinger(zone, base, moved, { signal } = {}) {
    let id = null;
    let box = null;
    function reset() {
        if (id === null) return;
        id = null;
        moved(0, 0, box);
        zone.classList.remove('is-held');
    }
    const follow = (event) => moved(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2, box);
    const on = (type, go, extra) => { if (zone) zone.addEventListener(type, go, { signal, ...extra }); };

    // (A finger held down brings up a magnifier on an iPhone, and a menu elsewhere.)
    on('touchstart', (event) => { if (event.cancelable !== false) event.preventDefault(); }, { passive: false });
    on('contextmenu', (event) => event.preventDefault());
    on('pointerdown', (event) => {
        id = event.pointerId;
        box = (base || zone).getBoundingClientRect();
        follow(event);
        zone.classList.add('is-held');
        // (Followed off the ring, and off the edge of its zone.)
        try { zone.setPointerCapture(id); } catch (e) { /* not capturable */ }
    });
    on('pointermove', (event) => { if (event.pointerId === id) follow(event); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(type, (event) => { if (event.pointerId === id) reset(); });
    return { reset };
}

/** The stick: `{ at(), reset() }`, where `at` is `{ x, y }`. */
export function createStick(zone, K, { signal } = {}) {
    const knob = partOf(zone, '.joystick-thumb-fixed');
    let at = { x: 0, y: 0 };
    const { reset } = createFinger(zone, partOf(zone, '.joystick-base-fixed'), (dx, dy) => {
        at = stickAt(dx, dy, K.radius);
        if (knob) knob.style.transform = `translate(${(at.x * K.radius).toFixed(1)}px, ${(at.y * K.radius).toFixed(1)}px)`;
    }, { signal });
    return { at: () => at, reset };
}

/** The slider: `{ at(), reset() }`, where `at` is -1 at its left end and 1 at its
 *  right. HOW LONG IT IS, IS THE STYLESHEET'S (it is shorter on the narrowest
 *  phones), so it is measured as a finger comes down. */
export function createSlider(zone, { signal } = {}) {
    const knob = partOf(zone, '.nm-turn-knob');
    const fill = partOf(zone, '.nm-turn-fill');
    let at = 0;
    const { reset } = createFinger(zone, partOf(zone, '.nm-turn'), (dx, dy, box) => {
        const travel = travelOf(box);
        at = between(dx / travel, -1, 1);
        if (knob) knob.style.transform = `translateX(${(at * travel).toFixed(1)}px)`;
        // (It is drawn out to the right, so less than nothing is to the left.)
        if (fill) fill.style.transform = `scaleX(${at.toFixed(3)})`;
    }, { signal });
    return { at: () => at, reset };
}

/** The two of them: `walk()` and `turn()` are what they ask for now, and `reset`
 *  lets go of both, behind a card and when the window loses the focus. */
export function createThumbs({ left, right }, K, { signal } = {}) {
    const feet = createStick(left, K, { signal });
    const eyes = createSlider(right, { signal });
    return {
        walk: () => walkOf(feet.at(), K),
        turn: () => turnOf(eyes.at(), K),
        reset() { feet.reset(); eyes.reset(); }
    };
}
