// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * thumbs.js - a phone's way through the woods: a stick under each thumb, and a
 * lantern that lights because it is looked at.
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
 *   THE RIGHT ONE LOOKS. GENTLE IN THE MIDDLE, which the shared pair is not
 *   (controls-1.0.0.js turns by as much as it is pushed): here the view is the
 *   flashlight, and holding it on somebody is how they are stopped. Each way is
 *   eased by itself, so a thumb going across in an arc does not nod the view.
 *
 *   A LANTERN LIGHTS WHILE IT IS LOOKED AT from as near as anybody else has to
 *   be, and takes as long. There is nothing to press. A phone held upright shows
 *   less to each side than a held key is allowed (walk.js `ready`), so this has
 *   a rule of its own: in the middle of the picture, whatever shape that is and
 *   however far it is zoomed.
 *
 * The rings are the house's own (styles-1.0.0.css, `#joystick-zone` and
 * `#look-joystick-zone`), and the listening is Leaf Blower's stick.js, written for
 * one of them. A third scene to want this is the time to share it.
 *
 * PURE but for `createStick`: the rest is numbers in and numbers out.
 */

const between = (value, least, most) => Math.max(least, Math.min(most, value));

/** Where a finger `dx`, `dy` pixels from the middle of the ring has the stick:
 *  `{ x, y }`, no further out than 1, which is `radius` pixels. Down is +y. */
export function stickAt(dx, dy, radius) {
    const far = Math.hypot(dx, dy);
    const k = far > radius ? 1 / far : 1 / radius;
    return { x: dx * k, y: dy * k };
}

/** How far past the middle a stick is, 0 to 1, where `dead` of it is nothing. */
const pushOf = ({ x, y }, dead) => between((Math.hypot(x, y) - dead) / (1 - dead), 0, 1);

/** What the left stick asks of the feet, `{ forward, side }`, as walk.js has it. */
export function walkOf(stick, K) {
    const push = pushOf(stick, K.dead);
    if (!push) return { forward: 0, side: 0 };
    const share = (K.crawl + (1 - K.crawl) * push) / Math.hypot(stick.x, stick.y);
    return { forward: -stick.y * share || 0, side: stick.x * share };
}

/** What the right one asks of the view, `{ across, up }` in radians a second. */
export function turnOf(stick, K) {
    const push = pushOf(stick, K.dead);
    if (!push) return { across: 0, up: 0 };
    const share = push / Math.hypot(stick.x, stick.y);
    const eased = (part) => Math.sign(part) * Math.abs(part * share) ** K.curve;
    return { across: eased(stick.x) * K.across, up: -eased(stick.y) * K.up };
}

/**
 * Whether a lantern is being looked at. It is `aside` and `above` the middle of
 * the picture, and the picture goes `half.across` and `half.up` from there, all
 * in radians. Once it is, it is let wander by `K.keeps` before it is not
 * (`already`), or a thumb that was not quite still would stop and start it.
 */
export function isLookedAt({ aside, above }, half, K, already = false) {
    const most = Math.min(K.gaze, half.across * K.middle) * (already ? K.keeps : 1);
    return Math.abs(aside) <= most && Math.abs(above) <= half.up * K.tall;
}

/**
 * A stick: one finger on `zone`, measured from the middle of the ring in it, and
 * the knob going after it. A finger that comes down while another is thought to
 * be there has it (a browser does not always say that one has gone, and the
 * stick would be stuck). Returns `{ at(), reset() }`.
 */
export function createStick(zone, K, { signal } = {}) {
    const middle = { x: 0, y: 0 };
    let id = null;
    let at = { x: 0, y: 0 };
    const part = (name) => (zone ? zone.querySelector(name) : null);
    const ring = part('.joystick-base-fixed');
    const knob = part('.joystick-thumb-fixed');

    function put(x, y) {
        at = stickAt(x, y, K.radius);
        if (knob) knob.style.transform = `translate(${(at.x * K.radius).toFixed(1)}px, ${(at.y * K.radius).toFixed(1)}px)`;
    }
    function reset() {
        if (id === null) return;
        id = null;
        put(0, 0);
        zone.classList.remove('is-held');
    }
    const follow = (event) => put(event.clientX - middle.x, event.clientY - middle.y);
    const on = (type, go, extra) => { if (zone) zone.addEventListener(type, go, { signal, ...extra }); };

    // (A finger held down brings up a magnifier on an iPhone, and a menu elsewhere.)
    on('touchstart', (event) => { if (event.cancelable !== false) event.preventDefault(); }, { passive: false });
    on('contextmenu', (event) => event.preventDefault());
    on('pointerdown', (event) => {
        id = event.pointerId;
        const box = (ring || zone).getBoundingClientRect();
        middle.x = box.left + box.width / 2;
        middle.y = box.top + box.height / 2;
        follow(event);
        zone.classList.add('is-held');
        // (Followed off the ring, and off the edge of its zone.)
        try { zone.setPointerCapture(id); } catch (e) { /* not capturable */ }
    });
    on('pointermove', (event) => { if (event.pointerId === id) follow(event); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) on(type, (event) => { if (event.pointerId === id) reset(); });

    return { at: () => at, reset };
}

/** The two of them: `walk()` and `turn()` are what they ask for now, and `reset`
 *  lets go of both, behind a card and when the window loses the focus. */
export function createThumbs({ left, right }, K, { signal } = {}) {
    const feet = createStick(left, K, { signal });
    const eyes = createStick(right, K, { signal });
    return {
        walk: () => walkOf(feet.at(), K),
        turn: () => turnOf(eyes.at(), K),
        reset() { feet.reset(); eyes.reset(); }
    };
}
