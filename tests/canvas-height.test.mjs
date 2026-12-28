// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * No scene's canvas is as high as a phone's screen would be without its address
 * bar.
 *
 * WHY THIS FILE EXISTS. 100vh on a phone is the height with the address bar gone,
 * and on a page that does not scroll it never goes. The renderer is sized from
 * window.innerHeight, which is what can really be seen. Until 2026-12-27 the
 * shared sheet made #game-canvas 100vh, and in the scenes whose renderer leaves
 * the canvas's style alone (`setSize(w, h, false)`, which is what the shared
 * resolution part does) the picture was drawn for the one height and stretched
 * to the other. Corner Office, Whitestone Home Care, Ember Titans and The Tree
 * Line all had it. In the others three.js writes the height onto the canvas,
 * which hid it. Nothing shows on a desktop, where the two heights are the same.
 *
 * So each page is read as a browser would read it: every sheet it links, in
 * order, and the last word on its canvas's height.
 */
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const WWW = join(process.cwd(), 'www');

/** The canvas a scene is drawn on, by what the scenes call it. */
const canvasOf = (html) => (html.match(/<canvas id="(game-canvas|scene)"/) || [])[1] || null;

/** Every height a sheet gives `#id` by that name alone, in order. */
function heightsIn(css, id) {
    const out = [];
    for (const [, selectors, body] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        if (!selectors.split(',').some((one) => one.trim() === `#${id}`)) continue;
        for (const [, value] of body.matchAll(/(?:^|[;\s])(?:min-|max-)?height\s*:\s*([^;]+)/g)) out.push(value.trim());
    }
    return out;
}

const SCENES = [];
for (const entry of await readdir(WWW, { withFileTypes: true })) {
    const page = join(WWW, entry.name, 'index.html');
    if (!entry.isDirectory() || !existsSync(page)) continue;
    const html = await readFile(page, 'utf8');
    const id = canvasOf(html);
    if (!id) continue;
    // (Not the sheet that is only for a browser with no JavaScript, which has no canvas.)
    const sheets = [...html.replace(/<noscript>[\s\S]*?<\/noscript>/g, '').matchAll(/<link rel="stylesheet" href="([^"?]+)/g)]
        .map(([, href]) => resolve(dirname(page), href));
    const heights = [];
    for (const sheet of sheets) heights.push(...heightsIn(await readFile(sheet, 'utf8'), id));
    SCENES.push({ scene: entry.name, heights });
}

test('every scene is read, or this passes on nothing', () => {
    expect(SCENES.length).toBeGreaterThan(20);
    for (const name of ['office', 'whitestone', 'titan', 'nightmare', 'garden']) expect(SCENES.map(({ scene }) => scene)).toContain(name);
});

test('EVERY SCENE\'S CANVAS IS AS HIGH AS WHAT CAN BE SEEN, by every rule there is for it', () => {
    // Named, so a failure says which scene and what it was given.
    const wrong = SCENES.filter(({ heights }) => !heights.length || heights.some((height) => height !== '100%'));
    expect(wrong).toEqual([]);
});
