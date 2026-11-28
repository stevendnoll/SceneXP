// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * teach.js - which prompt shows now (PRD 15.5).
 *
 * ENTIRELY PURE. No DOM, no clock. A function of what has happened so far.
 *
 * ONE AT A TIME, EACH THE FIRST TIME IT MATTERS, GONE ONCE ACTED ON. Seven
 * prompts:
 *
 *   fire     the first titan breaks the ground     until a round is fired
 *   rubble   a boulder is in the air               until one is shot down
 *   pickup   the first weapon icon is up           until an icon is taken
 *   fuel     a titan is near a jet or fuel truck   until one is set off
 *            that could still go up
 *   aim      the first rounds have landed          until one lands on a weak point
 *                                                  (the head, the neck or a knee)
 *   ammo     the belt is running low               until ammunition is called
 *   repair   the emplacement has been struck       until a repair is called
 *   air      a second titan is out on the plain    until a strike is called
 *
 * THE ORDER IS WHO SPEAKS FIRST WHEN SEVERAL ARE DUE, and after firing it
 * is the two that are about something gone in seconds: a boulder is in the
 * air for six, and an icon hangs for ten. (The pickup's was last, the
 * order a first run met them in, until rubble could hurt the line early.
 * A visitor who had not yet called for a repair was then still being told
 * to when the first icon came and went, and was told of the icon as it
 * vanished.) THEN THE REPAIR, since the line is being hit: it came after
 * the fuel tip, the aim and the ammunition until the titans walked faster
 * (2026-11-25), when a Medium run nobody defended was lost before it was
 * ever said, the fuel tip having come back each time the rubble's and the
 * icon's stepped aside. The rest are in the order a first run meets them.
 *
 * A prompt becomes DUE the first time its moment comes and stays due until
 * its action is done. The one that shows is the earliest in the list that
 * is due, so a later lesson never talks over an earlier one, and the
 * earlier one steps aside the moment it is done.
 *
 * A PROMPT NOBODY ACTS ON GIVES UP. A visitor who never calls for a repair
 * would otherwise read "Press F to repair" for the rest of the run, and
 * nothing after it would ever be shown. After `giveUp` seconds on the screen
 * a prompt is retired as if it had been done.
 *
 * The words are here too, written for the device in hand, so the house
 * style is tested with them.
 */

/** The prompts, in the order they are taught. */
export const PROMPTS = Object.freeze(['fire', 'rubble', 'pickup', 'repair', 'fuel', 'aim', 'ammo', 'air']);

/** Nothing taught yet. */
export function createTeach() {
    return { due: {}, done: {}, showing: null, since: 0 };
}

/**
 * What the lessons need to know about a run, from the rules' state:
 * `{ time, seen, fired, hits, weak, beltShare, struck, out, icons, called, taken, rocks, shotDown }`.
 *
 *   rocks      boulders in the air now, and `shotDown` those broken so far
 *   nearFuel   a titan is within the blast of a jet or truck that can
 *              still go up, and `blown` how many have gone up so far
 *   seen       a titan has broken the ground, or (with fog) reached the
 *              lights stage or nearer
 *   out        how many living titans have emerged
 *   called     `{ ammo, repair, air }`, calls made so far
 *   repairs    whether this difficulty has repairs at all (Chaos has
 *              none, so the repair tip never comes there)
 *   taken      icons taken so far
 */
export function factsOf(state) {
    const living = state.titans.filter((titan) => !titan.fall);
    return {
        time: state.time,
        // From the moment one breaks the ground (titans.js `told`), which
        // with the fog off is the moment it can be seen.
        seen: living.some((titan) => titan.stage !== 'hidden' || titan.told > 0),
        fired: state.stats.fired,
        hits: state.stats.hits,
        weak: state.stats.weak,
        beltShare: state.gun.belt / state.gun.beltMax,
        struck: state.stats.taken > 0,
        out: living.filter((titan) => titan.stage === 'emerged').length,
        icons: state.icons.length,
        called: state.radio.used,
        repairs: state.radio.repairs !== false,
        taken: state.stats.icons,
        rocks: state.rocks ? state.rocks.length : 0,
        shotDown: state.stats.rocks || 0,
        nearFuel: Boolean(state.hazards && state.hazards.near),
        blown: state.stats.blown || 0
    };
}

const WHEN = {
    fire: (f) => f.seen,
    rubble: (f) => f.rocks > 0,
    aim: (f) => f.hits > 0,
    ammo: (f, cfg) => f.beltShare < cfg.lowBelt,
    repair: (f) => f.struck && f.repairs !== false,
    air: (f) => f.out >= 2,
    pickup: (f) => f.icons > 0,
    fuel: (f) => f.nearFuel
};

const UNTIL = {
    fire: (f) => f.fired > 0,
    rubble: (f) => f.shotDown > 0,
    aim: (f) => f.weak > 0,
    ammo: (f) => f.called.ammo > 0,
    repair: (f) => f.called.repair > 0,
    air: (f) => f.called.air > 0,
    pickup: (f) => f.taken > 0,
    fuel: (f) => f.blown > 0
};

/**
 * One look at the run. Returns the prompt to show, or null, and updates
 * `teach` in place. `on` is the visitor's setting: with tips off nothing
 * shows, but what has been done is still noted, so turning them on mid-run
 * does not replay lessons already learned.
 */
export function stepTeach(teach, facts, config, on = true) {
    for (const id of PROMPTS) {
        if (UNTIL[id](facts)) teach.done[id] = true;
        if (!teach.done[id] && !teach.due[id] && WHEN[id](facts, config)) teach.due[id] = true;
    }
    if (teach.showing && facts.time - teach.since >= config.giveUp) teach.done[teach.showing] = true;

    const next = on ? PROMPTS.find((id) => teach.due[id] && !teach.done[id]) || null : null;
    if (next !== teach.showing) {
        teach.showing = next;
        teach.since = facts.time;
    }
    return next;
}

const WORDS = {
    fire: {
        keys: 'That is a titan, climbing out of the ground. Hold the left mouse button, or Space, to fire.',
        touch: 'That is a titan, climbing out of the ground. Hold FIRE with one thumb and drag with the other to aim.'
    },
    rubble: {
        keys: 'That titan threw a boulder at the line. Shoot it out of the air before it lands.',
        touch: 'That titan threw a boulder at the line. Shoot it out of the air before it lands.'
    },
    fuel: {
        keys: 'A titan is walking past a jet or some fuel. Shoot it a few times to set it off under the titan.',
        touch: 'A titan is walking past a jet or some fuel. Shoot it a few times to set it off under the titan.'
    },
    aim: {
        keys: 'Aim for the glowing seams. The head, the neck and the knees are the weak points.',
        touch: 'Aim for the glowing seams. The head, the neck and the knees are the weak points.'
    },
    ammo: {
        keys: 'Your belt is running low. Press R to request ammunition.',
        touch: 'Your belt is running low. Tap AMMO to request ammunition.'
    },
    repair: {
        keys: 'The emplacement was hit. Press F to call for repairs.',
        touch: 'The emplacement was hit. Tap REPAIR to call for repairs.'
    },
    air: {
        keys: 'Two titans are out. Put the reticle where one will be in ten seconds and press G for air support.',
        touch: 'Two titans are out. Put the reticle where one will be in ten seconds and tap AIR for air support.'
    },
    pickup: {
        keys: 'A weapon is hanging in the air. Shoot it to take it.',
        touch: 'A weapon is hanging in the air. Tap it, or shoot it, to take it.'
    }
};

/** A prompt's words, for a keyboard and mouse or for a touch screen. */
export function promptText(id, touch = false) {
    const words = WORDS[id];
    return words ? words[touch ? 'touch' : 'keys'] : '';
}

/** The three lines of how to play on the briefing card (PRD 6.3). */
export function howToPlay(touch = false) {
    return touch
        ? [
            'Drag with one thumb to aim, and hold FIRE with the other. Tap ZOOM for a closer look.',
            'Aim for the glowing seams: head, neck, chest and knees. Shoot down any rubble they throw.',
            'Tap AMMO, REPAIR or AIR to radio for help. Calls are limited, so choose well.'
        ]
        : [
            'Move the mouse to aim, hold the left button to fire, and scroll to zoom. The arrow keys and Space work too.',
            'Aim for the glowing seams: head, neck, chest and knees. Shoot down any rubble they throw.',
            'Press R for ammunition, F for repairs and G for air support. Calls are limited, so choose well.'
        ];
}
