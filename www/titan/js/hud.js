// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * hud.js - what the visitor is told while they play: the reticle's marks,
 * the emplacement's health, the belt, the radio, the titans' bars, the
 * markers at the frame's edge, one line of notice, one prompt, and a live
 * region for anyone listening instead of looking.
 *
 * The HUD is HTML over the canvas. Positions are written through the CSSOM
 * (`style.transform`), which the page's security policy allows where a
 * style attribute it would not.
 *
 * THE RULES OF PLACING ARE PURE, at the top, and tested without a page:
 *
 *   - `projectToFrame` says where a point in the world is in the frame, by
 *     the same arithmetic the camera does. tests/titan-hud holds it to a
 *     real three.js camera.
 *   - A TITAN'S BAR IS HELD TO THE FRAME'S EDGE (PRD 8.6.2). It sits above
 *     the head while the head is in the frame. A titan at the line is a
 *     hundred meters tall and its head is usually out of the top, and a bar
 *     drawn up there is a bar nobody sees, so it is held at the nearest
 *     point inside the frame instead (`placeBar`).
 *   - NO MARKER FOR A TITAN THE FOG IS HIDING (PRD 15.1.4). A marker at
 *     the frame's edge is given only for a titan that has emerged, so the
 *     HUD never points at what the fog has not given away. A BAR COMES
 *     SOONER, with the titan's silhouette, but only over a titan that is in
 *     the frame: a bar held at the side of the frame for a titan out of it
 *     would be a marker by another name (`fromStage`, and the config's
 *     `hud.barFrom` and `hud.markerFrom`).
 *   - AND ONLY OVER THE TITAN UNDER THE RETICLE (Steve's QA of E1). A bar
 *     over every titan hung one in the fog before its titan had walked
 *     out. Now the bar over the head, and the larger one with the kind's
 *     name, are both for the titan being aimed at, and stay a moment after
 *     the reticle leaves it (`hud.barLinger`).
 *
 * NOTHING IS TOLD BY COLOR ALONE (PRD 15.1.3). Every bar carries its number,
 * the radio's pips carry a count, a weak-point hit turns the reticle's mark
 * to a different SHAPE, and a marker says which way with an arrow.
 *
 * A LIVE WEAPON ICON IS NAMED, AND POINTED AT WHEN IT IS OUT OF VIEW (PRD
 * 11.2.6 and 15.1, TASKS T4). In the frame it has its name beside it. Off
 * to a side it has a marker at that edge with its name and the seconds it
 * has left. Either way a small glyph goes with the name, a shape drawn by
 * the stylesheet (a rocket on its fins: there were three shapes until the
 * flak cannon and the lance were retired). An icon is the visitor's to find, on a
 * schedule they can learn, so unlike a titan in the fog it is always
 * pointed at.
 *
 * A CALL THAT WOULD DO NOTHING IS SHOWN AS ONE (PRD 10.1.1, TASKS T3). Each
 * call's chip is drawn hollow, with a broken edge, while the rules would
 * refuse it, and says so to a screen reader (`aria-disabled`). It is NOT
 * switched off: pressing it still answers, in words, with the reason. A
 * button that silently does nothing teaches nobody why. What is shown comes
 * from the rules' own answer (sim.js `refusals`), so the chip and the press
 * cannot disagree.
 *
 * THE LIVE REGION SPEAKS ONE SENTENCE AT A TIME, A FEW SECONDS APART
 * (PRD 18.5). A fight makes dozens of events a second. Read out as they
 * came they would be noise, and a screen reader would still be reading the
 * first when the run ended. `createAnnouncer` keeps a short queue, drops
 * what has gone stale, and lets the result through at once.
 */

import { aimRay, bearingOf, STAGES } from './field.min.js';

const DEG = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---- Words ------------------------------------------------------------------

/** A zoom as the HUD says it: "2.0x", with a real multiplication sign. */
export function zoomText(zoom) {
    return `${(Math.round(zoom * 10) / 10).toFixed(1)}\u00d7`;
}

/** A run clock: minutes and seconds. */
export function clockText(seconds) {
    const whole = Math.max(0, Math.floor(Number(seconds) || 0));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

const KINDS = { walker: 'Walker', strider: 'Strider', brute: 'Brute', apex: 'Apex' };
const WEAPONS = { mg: 'Machine gun', rockets: 'Rockets' };
const LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard', chaos: 'Chaos' };

export const kindName = (kind) => KINDS[kind] || 'Titan';
export const weaponName = (weapon) => WEAPONS[weapon] || 'Machine gun';

/** An icon just shown, as the notice says it, and as it is spoken (`side`
 *  from `sideOf`). Every icon is rockets since Steve's QA of 2026-11-25,
 *  so it no longer calls each one a new weapon. */
export function shownText(weapon, side = null) {
    return side ? `${weaponName(weapon)} ${side}. Shoot the icon to take them.` : `${weaponName(weapon)} are up. Shoot the icon to take them.`;
}

/** Rockets taken with rockets still in hand (gun.js giveWeapon): how many
 *  came, and how many that makes. */
export function moreText(added, shots) {
    return `${added} more rockets. ${shots} in hand.`;
}
export const levelName = (difficulty) => LEVELS[difficulty] || 'Medium';

const CALLS = {
    ammo: 'Ammunition is on its way.',
    repair: 'Repairs are under way.',
    air: 'Air support is inbound. Ten seconds.'
};

const REFUSALS = {
    'belt-full': 'Your belt is already full.',
    unlimited: 'Your rockets never run out. No ammunition is needed.',
    'no-repairs': 'There are no repairs in Chaos. Every hit counts.',
    reloading: 'A new belt is already on its way.',
    whole: 'The emplacement is not damaged.',
    repairing: 'Repairs are already under way.',
    'strike-inbound': 'An air strike is already on its way.',
    'no-target': 'Aim at the plain or at a titan to mark an air strike.',
    'no-calls': 'The radio is busy. Calls come back one at a time.'
};

/**
 * THE REASONS THAT HOLD FOR THE WHOLE RUN. On Chaos the rockets never run
 * out and there are no repairs, so those two chips could never be pressed
 * to any end: they are not shown at all, and the air strike's stands
 * alone. The keys still answer, in words, so a visitor who presses F from
 * habit is told why nothing came.
 */
export const FOR_THE_RUN = Object.freeze(['unlimited', 'no-repairs']);

/** What the HUD says when a call is made, and when one is refused. */
export const callText = (call) => CALLS[call] || '';
export const refusalText = (reason) => REFUSALS[reason] || REFUSALS['no-calls'];

/**
 * WHAT THE RADIO SAYS OF FRIENDLY FIRE (Steve, 2026-11-27), by what was
 * struck (friends.js KINDS): the line a real net would put out, once in a
 * while (main.js, config `friendly.tell`).
 */
const FRIENDLY = {
    heli: 'Check your fire! That is one of our helicopters.',
    warship: 'Check your fire! That is our ship in the bay.',
    tower: 'Check your fire! That is the control tower.',
    wheel: 'Check your fire! The titans are on the runway.',
    tank: 'Check your fire! That is one of our tanks.'
};
export const friendlyText = (kind) => FRIENDLY[kind] || 'Check your fire!';

/** What is said when a strike lands, by whether it hurt anything. */
export const strikeText = (hurt) => (hurt > 0 ? 'The air strike landed on target.' : 'The air strike landed wide.');

const HAZARDS = { airliner: 'Airliner', truck: 'Fuel truck', tank: 'Fuel tank' };

/** What a thing on the field that can be set off is called (hazards.js). */
export const hazardName = (kind) => HAZARDS[kind] || 'Fuel truck';

/** A jet, a fuel truck or a fuel tank gone up, in words: what it was, and
 *  how many titans its blast caught. */
export function blastText(kind, hurt) {
    const what = hazardName(kind);
    if (!(hurt > 0)) return `${what} destroyed.`;
    return hurt === 1 ? `${what} destroyed. The blast caught a titan.` : `${what} destroyed. The blast caught ${hurt} titans.`;
}

/** Whether a blast is worth telling: one the visitor set off, or one an
 *  air strike set off that caught a titan. A strike on the barricade going
 *  up one airliner after another is told by the strike's own line, not
 *  seven times more. */
export function blastTold(event) {
    return event.cause !== 'strike' || event.hurt.length > 0;
}

/** Which side of the gun a bearing is on, in words. */
export function sideOf(bearing) {
    if (bearing < -12 * DEG) return 'on the left';
    if (bearing > 12 * DEG) return 'on the right';
    return 'straight ahead';
}

/** The radio as the first Apex of a run breaks ground (TASKS T9d), `side`
 *  as `sideOf` says it. */
export function entranceText(side) {
    return `The Apex is coming up ${side}. Every gun on it.`;
}

/** A share as a whole percent that is never 0 while anything is left. */
export function percentOf(share) {
    const p = clamp(Number(share) || 0, 0, 1) * 100;
    return p > 0 ? Math.max(1, Math.round(p)) : 0;
}

// ---- Where things are in the frame ---------------------------------------

/** The camera's own axes for an aim: right, up and forward, each a unit. */
function axesOf(yaw, pitch) {
    const forward = aimRay(yaw, pitch);
    const right = [Math.cos(yaw), 0, Math.sin(yaw)];
    const up = [
        right[1] * forward[2] - right[2] * forward[1],
        right[2] * forward[0] - right[0] * forward[2],
        right[0] * forward[1] - right[1] * forward[0]
    ];
    return { right, up, forward };
}

/**
 * Where a world point is in the frame: `{ x, y, ahead }`, x and y from -1
 * to 1 with +y up (the frame's edges are at 1), and `ahead` false for a
 * point behind the camera, whose x says only which side it is on. `view` is `{ eye, yaw, pitch, fov, aspect }`, the
 * vertical field of view in degrees.
 */
export function projectToFrame(point, view) {
    const { right, up, forward } = axesOf(view.yaw, view.pitch);
    const d = [point[0] - view.eye[0], point[1] - view.eye[1], point[2] - view.eye[2]];
    const depth = d[0] * forward[0] + d[1] * forward[1] + d[2] * forward[2];
    const t = Math.tan(view.fov * DEG / 2);
    const across = d[0] * right[0] + d[1] * right[1] + d[2] * right[2];
    // BEHIND THE CAMERA IS A REAL PLACE FOR A TITAN TO BE. The gun turns 65
    // degrees and the far lane on the other side is 52 degrees out: 117
    // apart, which is behind the plane of the lens. Such a point has no
    // place in the frame, but it does have a SIDE, and the marker needs it.
    if (!(depth > 1e-6)) return { x: across < 0 ? -2 : 2, y: 0, ahead: false };
    return {
        x: across / (depth * t * view.aspect),
        y: (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / (depth * t),
        ahead: true
    };
}

/**
 * The aim that points at a place in the frame: the reverse of
 * `projectToFrame`. `nx` and `ny` run from -1 to 1 with +y up. This is how a
 * tap on the glass becomes a direction the rules can test against an icon.
 */
export function aimOfFrame(nx, ny, view) {
    const { right, up, forward } = axesOf(view.yaw, view.pitch);
    const t = Math.tan(view.fov * DEG / 2);
    const d = [0, 1, 2].map((i) => forward[i] + right[i] * nx * t * view.aspect + up[i] * ny * t);
    const length = Math.hypot(d[0], d[1], d[2]);
    return { yaw: Math.atan2(d[0], -d[2]), pitch: Math.asin(clamp(d[1] / length, -1, 1)) };
}

/** A point in the frame as CSS pixels from its top left corner. */
export function toPixels(projected, frame) {
    return { x: (projected.x + 1) / 2 * frame.width, y: (1 - projected.y) / 2 * frame.height };
}

/**
 * Where a titan's bar goes, in CSS pixels, for the top of its head as
 * projected: `{ x, y, held }`, or null for a head behind the camera. Above
 * the head while that is inside the frame, and otherwise HELD at the nearest
 * point of the band the HUD leaves clear, with `held` true.
 */
export function placeBar(projected, frame, hud) {
    if (!projected || !projected.ahead) return null;
    const at = toPixels(projected, frame);
    const want = { x: at.x, y: at.y - hud.headroom };
    const x = clamp(want.x, hud.edge + hud.barHalf, frame.width - hud.edge - hud.barHalf);
    const y = clamp(want.y, hud.top, frame.height - hud.bottom);
    return { x, y, held: x !== want.x || y !== want.y };
}

/**
 * A marker at the frame's edge for something out of view to one side:
 * `{ side, y }`, or null when it is inside the frame from side to side (out
 * of the top is the bar's business, not a marker's).
 */
export function edgeMarker(projected, frame, hud) {
    if (!projected) return null;
    // A point behind the camera is off to the side its x says.
    if (projected.ahead && Math.abs(projected.x) <= 1) return null;
    const side = projected.x < 0 ? 'left' : 'right';
    const y = projected.ahead ? toPixels(projected, frame).y : frame.height / 2;
    return { side, y: clamp(y, hud.top, frame.height - hud.bottom) };
}

/**
 * Where a live icon's name goes: `{ kind: 'label', x, y }` beside the icon
 * while it is in the frame from side to side, held inside the band the HUD
 * leaves clear, or `{ kind: 'marker', side, y }` at the frame's edge when it
 * is off to a side or behind. Null for no icon.
 */
export function placeIcon(projected, frame, hud) {
    if (!projected) return null;
    const aside = edgeMarker(projected, frame, hud);
    if (aside) return { kind: 'marker', side: aside.side, y: aside.y };
    const at = toPixels(projected, frame);
    return {
        kind: 'label',
        x: clamp(at.x + hud.iconGap, hud.edge, frame.width - hud.edge - hud.iconWide),
        y: clamp(at.y, hud.top, frame.height - hud.bottom)
    };
}

/** What a boulder's marker says: what it is, and the whole seconds until
 *  it lands. */
export function rockText(left) {
    return `Rubble ${Math.max(1, Math.ceil(left))} s`;
}

/** How many boulders can have a marker at once: more than any run has in
 *  the air together. */
export const ROCK_MARKERS = 3;

/** What an icon's marker says: its weapon, and the whole seconds it has left. */
export function iconText(weapon, left) {
    return `${weaponName(weapon)} ${Math.max(1, Math.ceil(left))} s`;
}

/**
 * The living titans that have reached a stage of their arrival, or passed
 * it: `fromStage(titans, 'silhouette')` is every living titan that is a
 * silhouette or has emerged. Each is `{ id, kind, share, stage, living }`
 * at least. A stage nobody defined is nobody.
 */
export function fromStage(titans, stage) {
    const least = STAGES.indexOf(stage);
    if (least < 0) return [];
    return titans.filter((titan) => titan.living && STAGES.indexOf(titan.stage) >= least);
}

/** The titans a marker at the frame's edge may point at: the EMERGED. */
export function shownTitans(titans) {
    return fromStage(titans, 'emerged');
}

// ---- The live region ---------------------------------------------------------

/** Which quarter of its health the emplacement is in: 4 when whole, 0 when gone. */
export function healthQuarter(health, max) {
    return clamp(Math.ceil(4 * health / max - 1e-9), 0, 4);
}

/**
 * One sentence at a time, at least `gap` seconds apart. `say(text, opts)`
 * queues one, `next(time)` returns the one to speak now or null. A sentence
 * with a `topic` replaces an unspoken one on the same topic (only the
 * latest health matters), the queue keeps the newest few, and an `urgent`
 * one (the result) is spoken at once and clears the rest. A `passing` one
 * (why a call was refused) is worth saying only while it is the latest
 * thing: it is dropped the moment anything newer is queued.
 */
export function createAnnouncer(gap, keep = 3) {
    let queue = [];
    let last = -Infinity;
    return {
        say(text, { topic = null, urgent = false, passing = false } = {}) {
            if (!text) return;
            if (urgent) {
                queue = [{ text, urgent: true }];
                return;
            }
            queue = queue.filter((one) => !one.passing && (!topic || one.topic !== topic));
            queue.push({ text, topic, passing });
            // The oldest gives way: by the time it could be read it is history.
            while (queue.length > keep) queue.shift();
        },
        next(time) {
            if (!queue.length) return null;
            if (!queue[0].urgent && time - last < gap) return null;
            last = time;
            return queue.shift().text;
        },
        pending: () => queue.length
    };
}

/**
 * The sentences a batch of the rules' events is worth (PRD 18.5): a titan
 * breaking out of the ground and then emerging, and from which side, the
 * emplacement's health at each quarter, a call made or why it was refused,
 * a strike landing, an icon appearing, a titan down and the transport it
 * let away, and the result.
 * `context` is `{ titans, maxHealth, healthBefore, total, felled }`, with
 * `felled` how many are down once the batch is over (without it, a titan
 * down is said without its count).
 *
 * A TITAN DOWN IS SAID (the accessibility sweep, 2026-11-29). It was only
 * shown, in the notice under the reticle, so somebody listening heard every
 * titan arrive and never one fall. Said as the notice says it, under one
 * topic, so two falls close together are told as the later.
 */
export function sentencesFor(events, context) {
    const out = [];
    let health = context.healthBefore;
    const deaths = events.filter((event) => event.type === 'death').length;
    let fallen = 0;
    for (const event of events) {
        if (event.type === 'breach' && event.moment === 'crack') {
            // Told as it breaks the ground, which is when it can be seen.
            const titan = context.titans.find((one) => one.id === event.id);
            if (titan) out.push({ text: `${kindName(titan.kind)} breaking out of the ground ${sideOf(bearingOf(titan.lane.to))}.` });
        } else if (event.type === 'rock') {
            // Which side it comes from, for somebody who cannot see it leave.
            out.push({ text: `Rubble incoming ${sideOf(Math.atan2(event.from[0], -event.from[2]))}. Shoot it out of the air.`, topic: 'rubble' });
        } else if (event.type === 'rock-shattered') {
            out.push({ text: 'Rubble shot down.', topic: 'rubble' });
        } else if (event.type === 'stage' && event.stage === 'emerged') {
            const titan = context.titans.find((one) => one.id === event.id);
            if (titan) out.push({ text: `${kindName(titan.kind)} emerging ${sideOf(bearingOf(titan.lane.to))}.` });
        } else if (event.type === 'damaged') {
            const before = healthQuarter(health, context.maxHealth);
            health = event.health;
            if (healthQuarter(health, context.maxHealth) < before && health > 0) {
                out.push({ text: `Emplacement at ${percentOf(health / context.maxHealth)} percent.`, topic: 'health' });
            }
        } else if (event.type === 'call' && event.ok) {
            out.push({ text: callText(event.call), topic: `call-${event.call}` });
        } else if (event.type === 'call') {
            // Somebody listening who presses a key and hears nothing has
            // been told nothing. The reason is said, if it is still news.
            out.push({ text: refusalText(event.reason), passing: true });
        } else if (event.type === 'strike-landed') {
            out.push({ text: strikeText(event.hurt.length) });
        } else if (event.type === 'hazard-blown' && blastTold(event)) {
            out.push({ text: blastText(event.kind, event.hurt.length), topic: 'hazard' });
        } else if (event.type === 'icon-shown') {
            out.push({ text: shownText(event.weapon, sideOf(Math.atan2(event.point[0], -event.point[2]))) });
        } else if (event.type === 'death') {
            fallen += 1;
            const felled = Number.isFinite(context.felled) ? context.felled - (deaths - fallen) : null;
            out.push({ text: felled === null ? 'Titan down.' : awayText(felled, context.total), topic: 'down' });
        } else if (event.type === 'result') {
            out.push({ text: resultLine(event), urgent: true });
        }
    }
    return out;
}

/**
 * WHAT A TITAN DOWN IS WORTH, in words: the city got out in time, and the
 * last of its people are flying out from this field, a transport for every
 * titan that falls. `felled` is how many are down now.
 */
export function awayText(felled, total) {
    return felled >= total ? 'Titan down. The last transport is away.' : `Titan down. Transport ${felled} of ${total} is away.`;
}

/** How many transports got away from a run that was lost, as a sentence. */
export function awayLine(felled) {
    if (felled <= 0) return 'No transport got away.';
    if (felled === 1) return 'One transport got away while you held it.';
    return `${felled} transports got away while you held it.`;
}

/** Which titan a lost run fell to: the one after the last it felled. */
const fellTo = (result) => Math.min(result.total, result.felled + 1);

/** What happened, in plain words (PRD 13.5 and 13.9). Whole, for somebody
 *  who is only listening. */
export function resultLine(result) {
    if (result.result === 'won') return `The line held. All ${result.total} titans are down.`;
    return `The line fell at titan ${fellTo(result)} of ${result.total}.`;
}

/**
 * The same, for under the end card's title. The title has already said
 * which way it went ("The line held"), and the card said it twice until
 * Steve's capture of 2026-11-24 showed the two lines one over the other.
 */
export function resultDetail(result) {
    if (result.result === 'won') return `All ${result.total} titans are down.`;
    return `It fell at titan ${fellTo(result)} of ${result.total}.`;
}

/** The share of shots that landed, and of those the share on a weak point,
 *  as whole percents. Nothing fired is nothing, not a division by zero. */
export function accuracyOf(result) {
    return {
        accuracy: result.fired > 0 ? Math.round(100 * result.hits / result.fired) : 0,
        weak: result.hits > 0 ? Math.round(100 * result.weak / result.hits) : 0
    };
}

// ---- The page ------------------------------------------------------------------

/** How many bars and markers are built: four titans on Hard, with room. */
const POOL = 6;

/**
 * The HUD on a page. `doc` is the document, `touch` whether the visitor is
 * on a touch screen. Returns `{ show, reset, update, mark, notice, prompt,
 * speak, tick }`.
 */
export function createHud({ doc, config, touch = false, foggy = config.fog.on !== false }) {
    // WITH NO FOG NOTHING IS HIDDEN, so a bar and a marker are for every
    // titan on the field. With fog, each waits for its own stage.
    const barFrom = foggy ? config.hud.barFrom : 'hidden';
    const markerFrom = foggy ? config.hud.markerFrom : 'hidden';
    const $ = (id) => doc.getElementById(id);
    const hud = { ...config.hud, barHalf: 46 };
    const el = {
        root: $('game-hud'), mark: $('hit-mark'), titans: $('titans-left'), clock: $('run-clock'),
        level: $('run-level'), healthFill: $('health-fill'), healthNumber: $('health-number'),
        healthPromise: $('health-promise'), healthNote: $('health-note'),
        weapon: $('weapon-name'), belt: $('belt-count'), beltNote: $('belt-note'),
        pips: $('radio-pips'), radioCount: $('radio-count'), radioNext: $('radio-next'),
        strike: $('strike-count'), notice: $('hud-notice'), prompt: $('prompt'),
        bars: $('titan-bars'), markers: $('edge-markers'), focus: $('focus-bar'),
        focusName: $('focus-name'), focusFill: $('focus-fill'), focusNumber: $('focus-number'),
        live: $('announcer'), calls: $('call-buttons'), icons: $('icon-marks'),
        zoomChip: $('zoom-chip'), zoomValue: $('zoom-value'), shade: $('scope-shade'), zoomButton: $('zoom-value-btn')
    };
    // The three calls' chips. On a touch screen they are the buttons.
    const chips = { ammo: $('call-ammo'), repair: $('call-repair'), air: $('call-air') };
    const announcer = createAnnouncer(config.hud.announceGap);
    const written = new Map();
    let markUntil = 0;
    let noticeUntil = 0;
    // The titan whose bar is up: the last one under the reticle, and until
    // when.
    let watched = null;

    /** Write text only when it has changed: the DOM is not touched sixty
     *  times a second for a number that moves once. */
    function text(node, value) {
        if (!node || written.get(node) === value) return;
        written.set(node, value);
        node.textContent = value;
    }

    function shown(node, on) {
        if (node) node.classList.toggle('hidden', !on);
    }

    /** A size as a whole percent, written only when it has changed. */
    function percent(node, property, value) {
        const key = `${property}:${value}`;
        if (!node || written.get(node) === key) return;
        written.set(node, key);
        node.style[property] = `${value}%`;
    }

    /** Show each call's chip as available, or not (`off[call]` is the reason
     *  the rules would refuse it, or null), or not at all where the reason
     *  holds for the whole run (`FOR_THE_RUN`). With no answer from the
     *  rules (no run on), every chip is shown. */
    function chipsShow(off) {
        for (const call of Object.keys(chips)) {
            const chip = chips[call];
            if (!chip) continue;
            const why = off ? off[call] : null;
            const gone = Boolean(why) && FOR_THE_RUN.includes(why);
            const state = gone ? 'gone' : why ? 'refused' : 'ready';
            if (written.get(chip) === state) continue;
            written.set(chip, state);
            chip.classList.toggle('hidden', gone);
            chip.classList.toggle('unavailable', Boolean(why) && !gone);
            chip.setAttribute('aria-disabled', why ? 'true' : 'false');
        }
    }

    function make(tag, className, parent) {
        const node = doc.createElement(tag);
        node.className = className;
        if (parent) parent.appendChild(node);
        return node;
    }

    // A bar for each titan that can be out at once, built once and reused.
    const bars = [];
    const markers = [];
    for (let i = 0; i < POOL; i++) {
        const bar = make('div', 'titan-bar hidden', el.bars);
        const track = make('span', 'bar-track', bar);
        bars.push({ node: bar, fill: make('span', 'bar-fill', track), number: make('span', 'bar-number', bar) });
        const marker = make('div', 'edge-marker hidden', el.markers);
        markers.push({ node: marker, arrow: make('span', 'edge-arrow', marker), label: make('span', 'edge-label', marker) });
    }
    const pips = [];

    // A live icon's name beside it, and its marker at the frame's edge.
    // One of each: the schedules never have two icons up at once.
    const iconLabel = make('div', 'icon-label hidden', el.icons);
    const iconMarker = make('div', 'edge-marker icon-marker hidden', el.icons);
    const icon = {
        label: iconLabel,
        labelGlyph: make('span', 'icon-glyph', iconLabel),
        labelName: make('span', 'icon-name', iconLabel),
        marker: iconMarker,
        markerArrow: make('span', 'edge-arrow', iconMarker),
        markerGlyph: make('span', 'icon-glyph', iconMarker),
        markerName: make('span', 'edge-label', iconMarker)
    };

    // A marker for a boulder in the air that is off to a side: the visitor
    // was looking somewhere else when it was thrown. In a layer of their
    // own, made here (a marker places itself, so the layer needs no rule
    // of its own in the stylesheet).
    const rockLayer = make('div', 'rock-marks', el.root);
    const rockMarkers = [];
    for (let i = 0; i < ROCK_MARKERS; i++) {
        const marker = make('div', 'edge-marker rock-marker hidden', rockLayer);
        rockMarkers.push({ node: marker, arrow: make('span', 'edge-arrow', marker), label: make('span', 'edge-label', marker) });
    }

    /** A glyph's shape is its weapon's class, and nothing else about it. */
    function glyph(node, weapon) {
        if (written.get(node) === weapon) return;
        written.set(node, weapon);
        node.className = `icon-glyph ${weapon}`;
    }

    /** Put the HUD up, or take it down. `calls` is the three call buttons,
     *  which a screenshot mode with no run leaves off. */
    function show(on, calls = on) {
        if (el.root) el.root.classList.toggle('visible', on);
        if (el.calls) el.calls.classList.toggle('visible', calls);
    }

    /** A new run: its difficulty, how many calls it holds, everything cleared. */
    function reset(run) {
        text(el.level, levelName(run.difficulty));
        if (el.pips) {
            while (pips.length) el.pips.removeChild(pips.pop().node);
            for (let i = 0; i < run.calls; i++) {
                const node = make('span', 'radio-pip', el.pips);
                pips.push({ node, fill: make('span', 'radio-pip-fill', node) });
            }
        }
        chipsShow(null);
        if (el.root) el.root.classList.remove('repairing');
        for (const bar of bars) shown(bar.node, false);
        for (const marker of markers) shown(marker.node, false);
        for (const marker of rockMarkers) shown(marker.node, false);
        shown(el.focus, false);
        shown(icon.label, false);
        shown(icon.marker, false);
        shown(el.strike, false);
        shown(el.notice, false);
        shown(el.prompt, false);
        if (el.mark) el.mark.className = 'hit-mark';
        markUntil = 0;
        noticeUntil = 0;
        watched = null;
    }

    function place(node, x, y) {
        node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    }

    /**
     * One frame. `snap` is what the run looks like now (main.js builds it),
     * `frame` the window's size in CSS pixels, `now` a clock in seconds.
     */
    function update(snap, frame, now) {
        text(el.titans, String(snap.left));
        text(el.clock, clockText(snap.time));

        const health = percentOf(snap.health / snap.maxHealth);
        text(el.healthNumber, String(Math.ceil(snap.health)));
        if (el.healthFill) el.healthFill.style.width = `${health}%`;
        if (el.root) el.root.classList.toggle('low-health', snap.health <= snap.maxHealth / 4);
        // A repair under way: a hatched stretch of the bar says how far it
        // will fill, and a word says what is happening (PRD 10.3.1).
        const owed = Math.max(0, Number(snap.repair) || 0);
        percent(el.healthPromise, 'width', owed > 0 ? percentOf((snap.health + owed) / snap.maxHealth) : 0);
        text(el.healthNote, owed > 0 ? 'Repairing' : '');
        if (el.root) el.root.classList.toggle('repairing', owed > 0);

        // The belt, or the pickup's shots, with a word when it needs one.
        text(el.weapon, weaponName(snap.weapon));
        if (snap.weapon !== 'mg' && !Number.isFinite(snap.shots)) {
            // Chaos's rockets, which never run out.
            text(el.belt, '\u221e');
            text(el.beltNote, 'Unlimited');
        } else if (snap.weapon !== 'mg') {
            text(el.belt, String(snap.shots));
            text(el.beltNote, 'shots');
        } else if (snap.reloading > 0) {
            text(el.belt, '...');
            text(el.beltNote, 'Reloading');
        } else {
            text(el.belt, String(snap.belt));
            const low = snap.belt / snap.beltMax < config.hud.lowBelt;
            text(el.beltNote, snap.belt === 0 ? 'Empty. Firing reserve' : (low ? 'Low' : 'rounds'));
        }

        // A pip for each call, each refilling on its own timer. Without the
        // shares (an older caller), held ones are full and spent ones empty.
        pips.forEach((pip, i) => {
            const share = snap.pips && snap.pips[i] !== undefined ? snap.pips[i] : (i < snap.held ? 1 : 0);
            pip.node.classList.toggle('spent', share < 1);
            percent(pip.fill, 'height', share < 1 ? Math.floor(share * 100) : 100);
        });
        text(el.radioCount, `${snap.held} of ${pips.length}`);
        text(el.radioNext, snap.held < pips.length ? `Next in ${Math.ceil(snap.nextCall)} s` : '');
        if (snap.calls) chipsShow(snap.calls);

        shown(el.strike, snap.strikeIn !== null);
        if (snap.strikeIn !== null) text(el.strike, `Air strike in ${Math.ceil(snap.strikeIn)}`);

        // A bar for the titan under the reticle, if it is at least a
        // silhouette and in the frame, and a marker at the frame's edge for
        // any that has emerged and is off to a side. One that is off to a
        // side and has NOT emerged gets neither: that is the fog's to give
        // away.
        if (snap.focus !== null && snap.focus !== undefined) watched = { id: snap.focus, until: now + hud.barLinger };
        const watching = watched && now < watched.until ? watched.id : null;
        const list = fromStage(snap.titans, barFrom);
        const marked = fromStage(snap.titans, markerFrom);
        for (let i = 0; i < POOL; i++) {
            const titan = list[i];
            const bar = bars[i];
            const marker = markers[i];
            const at = titan ? placeBar(titan.head, frame, hud) : null;
            const aside = titan ? edgeMarker(titan.head, frame, hud) : null;
            const edge = aside && marked.includes(titan) ? aside : null;
            const barred = Boolean(at) && !aside && titan.id === watching;
            shown(bar.node, barred);
            shown(marker.node, Boolean(edge));
            if (barred) {
                place(bar.node, at.x, at.y);
                bar.node.classList.toggle('held', at.held);
                bar.fill.style.width = `${percentOf(titan.share)}%`;
                text(bar.number, `${percentOf(titan.share)}%`);
            }
            if (edge) {
                place(marker.node, edge.side === 'left' ? hud.edge : frame.width - hud.edge, edge.y);
                // The arrow is drawn by the stylesheet, and `right` turns it.
                marker.node.classList.toggle('right', edge.side === 'right');
                text(marker.label, `${kindName(titan.kind)} ${percentOf(titan.share)}%`);
            }
        }

        // A boulder off to a side is pointed at, soonest to land first.
        const aside = (snap.rocks || [])
            .map((rock) => ({ rock, edge: edgeMarker(rock.at, frame, hud) }))
            .filter((one) => one.edge)
            .sort((a, b) => a.rock.left - b.rock.left);
        rockMarkers.forEach((marker, i) => {
            const one = aside[i];
            shown(marker.node, Boolean(one));
            if (!one) return;
            place(marker.node, one.edge.side === 'left' ? hud.edge : frame.width - hud.edge, one.edge.y);
            marker.node.classList.toggle('right', one.edge.side === 'right');
            text(marker.label, rockText(one.rock.left));
        });

        // The live icon: its name beside it, or a marker at the edge.
        const live = snap.icons && snap.icons[0] ? snap.icons[0] : null;
        const where = live ? placeIcon(live.at, frame, hud) : null;
        shown(icon.label, Boolean(where) && where.kind === 'label');
        shown(icon.marker, Boolean(where) && where.kind === 'marker');
        if (where && where.kind === 'label') {
            place(icon.label, where.x, where.y);
            glyph(icon.labelGlyph, live.weapon);
            text(icon.labelName, weaponName(live.weapon));
        } else if (where) {
            place(icon.marker, where.side === 'left' ? hud.edge : frame.width - hud.edge, where.y);
            icon.marker.classList.toggle('right', where.side === 'right');
            glyph(icon.markerGlyph, live.weapon);
            text(icon.markerName, iconText(live.weapon, live.left));
        }

        // The titan under the reticle, larger, with its name.
        const focus = watching === null ? null : list.find((titan) => titan.id === watching);
        shown(el.focus, Boolean(focus));
        if (focus) {
            text(el.focusName, kindName(focus.kind));
            text(el.focusNumber, `${percentOf(focus.share)}%`);
            if (el.focusFill) el.focusFill.style.width = `${percentOf(focus.share)}%`;
        }

        if (markUntil && now >= markUntil && el.mark) {
            el.mark.className = 'hit-mark';
            markUntil = 0;
        }
        if (noticeUntil && now >= noticeUntil) {
            shown(el.notice, false);
            noticeUntil = 0;
        }
        tick(now);
    }

    /** Mark the reticle: 'hit', or 'weak' for a weak point (another shape). */
    function mark(kind, now) {
        if (!el.mark) return;
        el.mark.className = `hit-mark ${kind === 'weak' ? 'weak' : 'hit'}`;
        markUntil = now + config.hud.hitMark;
    }

    /** One line, for a few seconds: a call made, or why one was refused. */
    function notice(words, now) {
        if (!el.notice || !words) return;
        text(el.notice, words);
        shown(el.notice, true);
        noticeUntil = now + config.hud.notice;
    }

    /**
     * The sight's zoom: a chip that says it while it is in, the same number
     * on the touch button, and the frame's corners drawn in a little, more
     * as it goes in, which is what says "through a sight" without a word.
     * `sight` is the zoom's settings (config `lens.zoom`).
     */
    function zoom(value, sight) {
        const words = zoomText(value);
        const inn = value > sight.min + 0.02;
        if (written.get(el.zoomChip) !== inn) {
            written.set(el.zoomChip, inn);
            shown(el.zoomChip, inn);
        }
        text(el.zoomValue, words);
        text(el.zoomButton, words);
        if (el.shade) {
            const share = Math.round(Math.max(0, Math.min(1, (value - sight.min) / (sight.max - sight.min))) * 100) / 100;
            if (written.get(el.shade) !== share) {
                written.set(el.shade, share);
                el.shade.style.opacity = String(share);
            }
        }
    }

    /** The prompt, or none. */
    function prompt(words) {
        shown(el.prompt, Boolean(words));
        if (words) text(el.prompt, words);
    }

    /** Queue sentences for the live region. */
    function speak(sentences) {
        for (const one of sentences) announcer.say(one.text, one);
    }

    /** Let the live region say its next sentence, if it is time. A sentence
     *  the same as the last ("Rubble shot down.") is changed by a space a
     *  screen reader does not say, or it would not be said again: a live
     *  region speaks when its words change. */
    function tick(now) {
        const words = announcer.next(now);
        if (words && el.live) el.live.textContent = words === el.live.textContent ? `${words}\u00a0` : words;
    }

    return { show, reset, update, mark, notice, prompt, zoom, speak, tick, touch, pool: POOL };
}
