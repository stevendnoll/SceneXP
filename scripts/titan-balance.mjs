// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * titan-balance.mjs - the balance table for Titan Defense, from scripted
 * players run through the real rules without a browser (specs/titan
 * PLANNING 15.3). Run it after changing any number the rules read.
 *
 *   npm run build && node --experimental-vm-modules scripts/titan-balance.mjs [runs] [seed]
 *
 * One row for each player on each difficulty:
 *
 *   wins     how many runs of the batch were won
 *   won in   how long a won run took, on average
 *   lost at  how many titans had fallen when a lost run ended
 *   hits     the share of shots that hurt a titan. An OUTCOME of how steady
 *            the player's aim is, not a setting
 *   seam     of those, the share on a seam: head, neck, knee or chest
 *   weak     of those, the share on a weak point: head, neck or knee
 *   ammo, repair, air   calls made in a run
 *   icons    weapon icons taken
 *   fell at  how far out a titan was when it fell, on average
 *   arrived  how many titans reached the line
 *   blows    how many times the emplacement was struck
 *   rubble   boulders shot down, of those thrown at the line
 *
 * What the numbers are tuned toward (PRD 12): the modest player wins Easy
 * most of the time and loses Hard nearly always, the competent one wins
 * Medium about half the time, and the skilled one wins Hard more often than
 * not. Won runs take about three, five and eight minutes.
 *
 * The players set a starting point. They are not a real visitor.
 */

import { PLAYERS, playMany } from '../tests/helpers/titan-bot.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');

const runs = Number(process.argv[2]) || 40;
const seed = Number(process.argv[3]) || 20261123;

const pad = (value, width) => String(value).padStart(width);
// Rounded to a whole second first, so fifty-nine and a half is the next minute and never "5:60".
const clock = (seconds) => (seconds ? `${Math.floor(Math.round(seconds) / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}` : '-');

console.log(`Titan Defense balance, ${runs} runs a row, seed ${seed}`);
console.log('difficulty  player      wins  won in  lost at  hits  seam  weak  ammo  repair  air  icons  fell at  arrived  blows     rubble');
for (const difficulty of ['easy', 'medium', 'hard']) {
    for (const player of Object.keys(PLAYERS)) {
        const r = playMany(CONFIG, difficulty, player, runs, seed);
        console.log([
            difficulty.padEnd(10), player.padEnd(10),
            pad(`${Math.round(r.winRate * 100)}%`, 5),
            pad(clock(r.wonSeconds), 7),
            pad(r.wins === runs ? '-' : r.lostAt.toFixed(1), 8),
            pad(`${Math.round(r.hitRate * 100)}%`, 5),
            pad(`${Math.round(r.seamRate * 100)}%`, 5),
            pad(`${Math.round(r.weakRate * 100)}%`, 5),
            pad(r.ammo.toFixed(1), 5),
            pad(r.repair.toFixed(1), 7),
            pad(r.air.toFixed(1), 4),
            pad(r.icons.toFixed(1), 6),
            pad(`${Math.round(r.fellAt)} m`, 8),
            pad(r.arrived.toFixed(1), 8),
            pad(r.blows.toFixed(1), 6),
            pad(`${r.shotDown.toFixed(1)} of ${r.thrown.toFixed(1)}`, 10)
        ].join(' ') + (r.timeouts ? `   (${r.timeouts} never ended)` : ''));
    }
}
