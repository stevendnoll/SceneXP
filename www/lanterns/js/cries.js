// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * cries.js - everything on the walk that is made ahead of time to be heard
 * (voicebox.js `createCries`): what comes out of a throat, every footstep, the
 * boards of the cabin and the leaves.
 *
 * ONE LIST, SO THAT TWO PLACES MAKE THE SAME THING OF IT. The page has it
 * (walkground.js), and so does the worker that does the making for the page
 * (voiceworker.js). The order matters: it is part of what each one is made from.
 */

import { CRIES } from './walkvoices.min.js';
import { FOOTFALLS, THEIR_FEET } from './footfall.min.js';
import { CABIN_CRIES } from './cabinvoices.min.js';
import { WEATHER_CRIES } from './weathervoices.min.js';

export const EVERY_CRY = Object.freeze({ ...CRIES, ...FOOTFALLS, ...CABIN_CRIES, ...WEATHER_CRIES, ...THEIR_FEET });
