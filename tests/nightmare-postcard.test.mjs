// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The night, handed on (www/nightmare/js/postcard.js, 2026-12-21).
 *
 * Steve: "Would it be possible to generate shareable images, and maybe even
 * shareable videos? The most shareable video would be if the user
 * dies/loses."
 *
 * What is held here is everything about a picture and a video that is not
 * the scene: what they say, how long a video is and what is in each second
 * of it, where the words sit and that they can be read there. That the
 * page stages the scene for each of those seconds, records it, and hands
 * the file on is tests/nightmare-main's.
 */
const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const P = await import('../www/nightmare/js/postcard.js');
const F = await import('../www/nightmare/js/finale.js');
const { burnEnd, burnAt } = await import('../www/nightmare/js/pyre.js');

const K = C.share.clip;
const E = C.ending;
const W = C.words.share;
const LOST = { won: false, level: 'medium', minutes: 27 * 60 + 47, side: 'behind' };
const WON = { won: true, level: 'medium', minutes: C.arc.clock.to, side: null };
const MOST = Math.max(...Object.values(C.levels).map((level) => level.arrivals.length));
const SIZES = [[1920, 1080], [1080, 1920], [1280, 720], [720, 1280]];

/** A 2D context that keeps what was asked of it. Text is half as wide as
 *  it is tall, a letter. */
function fakeContext({ spacing = true } = {}) {
    const calls = [];
    const kept = [];
    const g = {
        calls, globalAlpha: 1, fillStyle: '', font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic',
        save() { kept.push({ globalAlpha: g.globalAlpha, fillStyle: g.fillStyle, font: g.font }); calls.push(['save']); },
        restore() { Object.assign(g, kept.pop()); calls.push(['restore']); },
        fillRect(x, y, w, h) { calls.push(['rect', x, y, w, h, g.fillStyle, g.globalAlpha]); },
        fillText(text, x, y) { calls.push(['text', text, x, y, g.font, g.fillStyle, g.globalAlpha]); },
        measureText(text) { return { width: text.length * sizeOf(g.font) * 0.5 }; },
        createLinearGradient(x0, y0, x1, y1) {
            return { gradient: [x0, y0, x1, y1], stops: [], addColorStop(at, color) { this.stops.push([at, color]); } };
        }
    };
    if (spacing) g.letterSpacing = '0px';
    return g;
}
const sizeOf = (font) => Number(/([\d.]+)px/.exec(font)[1]);
const texts = (g) => g.calls.filter((call) => call[0] === 'text');
const rects = (g) => g.calls.filter((call) => call[0] === 'rect');

/** WCAG's relative luminance of a color, and the contrast of two. */
const luminance = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    const part = (v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * part(n >> 16) + 0.7152 * part((n >> 8) & 255) + 0.0722 * part(n & 255);
};
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

describe('WHAT IS WRITTEN ON THEM', () => {
    test('a night that was lost says when, and asks. A morning says so, and asks. Both carry the name, the difficulty and the address', () => {
        const lost = P.cardWords(LOST, 'Medium', W, C.site.title, C.share.url);
        expect(lost).toEqual({
            title: 'The Tree Line', level: 'Medium', line: 'It got me at 3:47 a.m.', ask: 'Can you make it to morning?', url: 'scenexp.com/nightmare'
        });
        const won = P.cardWords(WON, 'Hard', W, C.site.title, C.share.url);
        expect(won).toEqual({ title: 'The Tree Line', level: 'Hard', line: 'I made it to morning.', ask: 'Can you?', url: 'scenexp.com/nightmare' });
        // An hour ends in a period of its own, and the sentence has one.
        expect(lost.line).not.toMatch(/\.\./);
        // The address is the page's own, as a person would type it.
        expect(`https://www.${C.share.url}/`).toBe('https://www.scenexp.com/nightmare/');
    });

    test('what a screen reader is told a picture shows: what is in it, and its words, and never the face to one who won', () => {
        const lost = P.cardWords(LOST, 'Medium', W, C.site.title, C.share.url);
        expect(P.seenWords(LOST, lost, W)).toBe('A picture of your night. It shows the face of the one that reached you. It got me at 3:47 a.m. Can you make it to morning?');
        const won = P.cardWords(WON, 'Medium', W, C.site.title, C.share.url);
        expect(P.seenWords(WON, won, W)).toBe('A picture of your night. It shows one of them in your flashlight, two meters off. I made it to morning. Can you?');
        expect(P.seenWords(WON, won, W)).not.toMatch(/face/);
        // And the config's two meters is the frame's.
        expect(E.face.frames[C.share.picture.frame.won].range).toBe(2);
    });

    test('seconds are said as a person says them, and a file is named for the night it is', () => {
        expect(P.secondsWords(1)).toBe('1 second');
        expect(P.secondsWords(8)).toBe('8 seconds');
        expect(P.secondsWords(7.62)).toBe('8 seconds');
        expect(P.secondsWords(0)).toBe('0 seconds');
        expect(P.secondsWords(-3)).toBe('0 seconds');
        expect(P.fileName(C.share.file, LOST, 'mp4')).toBe('the-tree-line-night.mp4');
        expect(P.fileName(C.share.file, WON, 'jpg')).toBe('the-tree-line-morning.jpg');
    });

    test('NO WORD OF IT BREAKS THE HOUSE STYLE: no dash and no semicolon anywhere a visitor reads', () => {
        const all = [];
        const walk = (value) => (typeof value === 'string' ? all.push(value) : Object.values(value).forEach(walk));
        walk(W);
        expect(all.length).toBeGreaterThan(18);
        for (const words of all) {
            expect(words).not.toMatch(/[—–;]/);
            // Each is a sentence or a button, and says something.
            expect(words.trim()).toBe(words);
            expect(words.length).toBeGreaterThan(3);
        }
        // The three things a button can say are the three the page's markup starts with.
        expect([W.picture.share, W.video.make]).toEqual(['Share picture', 'Make a video']);
    });
});

describe('HOW BIG', () => {
    test('TURNED THE WAY THE VISITOR\'S OWN VIEW IS: a phone held upright makes an upright one', () => {
        expect(P.sizeFor(16 / 9, C.share.picture)).toEqual({ width: 1920, height: 1080 });
        expect(P.sizeFor(9 / 19.5, C.share.picture)).toEqual({ width: 1080, height: 1920 });
        expect(P.sizeFor(1, C.share.clip)).toEqual({ width: 1280, height: 720 });
        expect(P.sizeFor(0.99, C.share.clip)).toEqual({ width: 720, height: 1280 });
        // A video is no bigger than a picture, and a phone's is fewer bits.
        expect(K.long).toBeLessThanOrEqual(C.share.picture.long);
        expect(K.mobileBitrate).toBeLessThan(K.bitrate);
        // Both are 16 to 9, the shape the face's frames are aimed for.
        expect(K.long / K.short).toBeCloseTo(16 / 9, 9);
        expect(C.share.picture.long / C.share.picture.short).toBeCloseTo(16 / 9, 9);
    });
});

describe('A VIDEO OF A LOST NIGHT IS WHAT THE VISITOR WAS SHOWN (clipPlan, clipAt)', () => {
    const plan = P.clipPlan(LOST, 0, E, K);

    test('the camp, then its face on the night\'s own clock, then black, then the words: under ten seconds', () => {
        expect(plan).toMatchObject({ kind: 'lost', lead: K.lead, slate: K.slate, fade: K.fade });
        expect(plan.show).toBeCloseTo(E.face.black + K.dark, 12);
        expect(plan.total).toBeCloseTo(K.lead + E.face.black + K.dark + K.slate, 12);
        expect(plan.total).toBeLessThan(10);
        // Long enough to wonder what the video is of, and not to stop watching.
        expect(K.lead).toBeGreaterThanOrEqual(1.5);
        expect(K.lead).toBeLessThanOrEqual(3.5);
        // The black after it is a beat, and shorter than the night's own
        // wait for its card.
        expect(K.dark).toBeGreaterThan(0.3);
        expect(E.face.black + K.dark).toBeLessThan(E.face.card);
        // The words are up long enough to read both sentences.
        expect(K.slate - K.fade).toBeGreaterThan(2);
    });

    test('EVERY FRAME OF ITS FACE IS IN IT, at the moment the night showed it, and the shriek from its first to the black', () => {
        for (const [index, frame] of E.face.frames.entries()) {
            for (const moment of [frame.at + 0.001, (frame.at + frame.till) / 2, frame.till - 0.001]) {
                const M = P.clipAt(K.lead + moment, plan);
                expect(M.part).toBe('face');
                expect(M.at).toBeCloseTo(moment, 9);
                // What the page plays at that moment is that frame, lit.
                expect(F.faceAt(M.at, E.face, { glimpse: true, over: true }).frame).toBe(index);
                expect(M.words).toBe(0);
            }
        }
        // The face's part outlasts its black, so the black is in the video.
        const last = P.clipAt(K.lead + E.face.black + K.dark - 0.001, plan);
        expect(last.part).toBe('face');
        expect(F.faceAt(last.at, E.face).veil).toBe(true);
        expect(F.faceAt(last.at, E.face).shriek).toBe(false);
        expect(F.faceAt(E.face.black - 0.01, E.face).shriek).toBe(true);
    });

    test('its parts come in order and none is skipped, the words come up at the end and not before, and it is done at its last second and not sooner', () => {
        const seen = [];
        let before = -1;
        for (let t = 0; t <= plan.total + 0.5; t += 1 / 30) {
            const M = P.clipAt(t, plan);
            if (seen[seen.length - 1] !== M.part) {
                seen.push(M.part);
                // Each part begins at its own beginning.
                expect(M.at).toBeLessThan(1 / 30 + 1e-9);
            } else {
                expect(M.at).toBeGreaterThan(before);
            }
            before = M.at;
            if (M.part !== 'slate') expect(M.words).toBe(0);
            expect(M.done).toBe(t >= plan.total);
        }
        expect(seen).toEqual(['lead', 'face', 'slate']);
        const slate = K.lead + plan.show;
        expect(P.clipAt(slate, plan)).toMatchObject({ part: 'slate', words: 0, done: false });
        expect(P.clipAt(slate + K.fade / 2, plan).words).toBeCloseTo(0.5, 9);
        expect(P.clipAt(slate + K.fade, plan).words).toBe(1);
        // A moment that is no moment is the first.
        expect(P.clipAt(NaN, plan)).toMatchObject({ part: 'lead', at: 0, done: false });
        expect(P.clipAt(-4, plan)).toMatchObject({ part: 'lead', at: 0 });
    });

    test('how long is left is said in whole seconds, down to none', () => {
        expect(P.secondsLeft(0, plan)).toBe(Math.ceil(plan.total));
        expect(P.secondsLeft(plan.total - 0.4, plan)).toBe(1);
        expect(P.secondsLeft(plan.total, plan)).toBe(0);
        expect(P.secondsLeft(plan.total + 9, plan)).toBe(0);
        expect(P.secondsLeft(-2, plan)).toBe(Math.ceil(plan.total));
    });
});

describe('A VIDEO OF A MORNING IS THE SUN ON THEM', () => {
    test('no lead: the day comes up at once, EVERY ONE OF THEM HAS BURNED before the words, and they come over a camp with nobody in it', () => {
        for (const count of [1, 3, MOST]) {
            const plan = P.clipPlan(WON, count, E, K);
            expect(plan).toMatchObject({ kind: 'won', lead: 0, slate: K.slate });
            expect(plan.show).toBeCloseTo(burnEnd(count, E.won.burn) + K.after, 12);
            expect(P.clipAt(0, plan)).toMatchObject({ part: 'burn', at: 0 });
            // The last of them is gone before the words begin.
            const slate = plan.show;
            for (let place = 0; place < count; place++) expect(burnAt(slate, place, E.won.burn).over).toBe(true);
            expect(P.clipAt(slate - 0.01, plan).part).toBe('burn');
            expect(P.clipAt(slate, plan).part).toBe('slate');
            expect(P.clipAt(plan.total, plan).done).toBe(true);
        }
        // The longest of them is still short enough to send.
        expect(P.clipPlan(WON, MOST, E, K).total).toBeLessThan(12);
        expect(K.after).toBeGreaterThan(0.4);
    });

    test('with nobody left to burn, the day is watched come up, most of the way', () => {
        const plan = P.clipPlan(WON, 0, E, K);
        expect(plan.show).toBe(K.empty);
        expect(K.empty).toBeGreaterThanOrEqual(E.won.rise * 0.75);
        expect(F.morningAt(K.empty, E.won).rise).toBeGreaterThan(0.85);
    });
});

describe('WHERE THE WORDS SIT (layoutCard)', () => {
    test('all of it inside the picture with air round it, one line under another, the same share of the short side whichever way it is turned', () => {
        for (const [width, height] of SIZES) {
            const L = P.layoutCard(width, height);
            const unit = Math.min(width, height) / 100;
            expect(L.pad).toBeCloseTo(unit * 6, 9);
            expect(L.most).toBeCloseTo(width - L.pad * 2, 9);
            const lines = [L.title, L.line, L.ask, L.url];
            for (const [i, at] of lines.entries()) {
                expect(at.x).toBe(L.pad);
                // Its head and its feet are inside the picture's margin.
                expect(at.y - at.size).toBeGreaterThanOrEqual(L.pad - unit * 0.2);
                expect(at.y).toBeLessThanOrEqual(height - L.pad + 1e-9);
                // Each one clear of the one over it.
                if (i > 0) expect(at.y - at.size).toBeGreaterThan(lines[i - 1].y);
            }
            // The sentence is the biggest thing, and the name the smallest.
            expect(L.line.size).toBeGreaterThan(L.ask.size * 1.5);
            expect(L.title.size).toBeLessThan(L.url.size);
            // The shades: the top one ends under the title, and the bottom
            // one begins well over the sentence and is at its darkest by
            // the sentence's head.
            expect(L.top).toBeGreaterThan(L.title.y + unit * 4);
            expect(L.foot).toBeLessThan(L.line.y - L.line.size - unit * 10);
            expect(L.foot + (height - L.foot) * L.shade.foot).toBeCloseTo(L.line.y - L.line.size, 6);
            expect(L.top * L.shade.top).toBeGreaterThan(L.title.y);
            expect(L.shade.top).toBeLessThan(1);
            // THE MIDDLE OF AN UPRIGHT PICTURE IS LEFT ALONE: the words
            // take the bottom of it, and less than four tenths.
            expect(L.line.y - L.line.size).toBeGreaterThan(height * (height > width ? 0.75 : 0.6));
        }
        // Turned, it is set alike.
        const wide = P.layoutCard(1920, 1080);
        const tall = P.layoutCard(1080, 1920);
        expect(tall.line.size).toBe(wide.line.size);
        expect(1920 - tall.url.y).toBeCloseTo(1080 - wide.url.y, 9);
    });

    test('EVERY WORD CAN BE READ ON THE BRIGHTEST THING BEHIND IT: on pure white under the shade, each ink is better than 4.5 to 1', () => {
        // White under `share` of black, as a browser lays one over the other.
        const under = (share) => {
            const v = Math.round(255 * (1 - share));
            return luminance(`#${v.toString(16).padStart(2, '0').repeat(3)}`);
        };
        const behind = under(P.CARD_SHADE.words);
        for (const ink of Object.values(P.CARD_INK)) expect(contrast(luminance(ink), behind)).toBeGreaterThan(4.5);
        expect(P.CARD_SHADE.edge).toBeGreaterThanOrEqual(P.CARD_SHADE.words);
        expect(P.CARD_SHADE.edge).toBeLessThan(1);
        // (With no shade the ember would not be read on a morning's sky.)
        expect(contrast(luminance(P.CARD_INK.ember), 1)).toBeLessThan(3);
    });
});

describe('WRITTEN (drawCard)', () => {
    const words = P.cardWords(LOST, 'Medium', W, C.site.title, C.share.url);

    test('the four lines where the layout has them, each in its ink, on the two shades, and the context left as it was found', () => {
        for (const [width, height] of SIZES) {
            const g = fakeContext();
            g.globalAlpha = 0.37;
            g.fillStyle = 'tomato';
            P.drawCard(g, width, height, words);
            const L = P.layoutCard(width, height);
            expect(texts(g).map((call) => call[1])).toEqual(['THE TREE LINE  ·  MEDIUM', 'It got me at 3:47 a.m.', 'Can you make it to morning?', 'scenexp.com/nightmare']);
            for (const [i, at] of [L.title, L.line, L.ask, L.url].entries()) {
                const [, text, x, y, font, ink, alpha] = texts(g)[i];
                expect([x, y]).toEqual([at.x, at.y]);
                expect(sizeOf(font)).toBeLessThanOrEqual(at.size + 0.01);
                // No wider than the picture's margins leave.
                expect(text.length * sizeOf(font) * 0.5).toBeLessThanOrEqual(L.most + 0.5);
                expect(ink).toBe([P.CARD_INK.ember, P.CARD_INK.line, P.CARD_INK.ask, P.CARD_INK.ember][i]);
                expect(alpha).toBe(1);
            }
            // The sentence is in the cards' serif and the rest is not.
            expect(texts(g)[1][4]).toContain('Georgia');
            expect(texts(g)[2][4]).not.toContain('Georgia');
            // The shades, drawn before any word, edge to edge.
            const [top, foot] = rects(g);
            expect(top.slice(1, 5)).toEqual([0, 0, width, L.top]);
            expect(foot.slice(1, 5)).toEqual([0, L.foot, width, height - L.foot]);
            expect(top[5].gradient).toEqual([0, 0, 0, L.top]);
            expect(foot[5].gradient).toEqual([0, L.foot, 0, height]);
            // Each is at its darkest where the words are, and nothing at its far edge.
            expect(top[5].stops).toEqual([[0, 'rgba(0, 0, 0, 0.92)'], [L.shade.top, 'rgba(0, 0, 0, 0.84)'], [1, 'rgba(0, 0, 0, 0)']]);
            expect(foot[5].stops).toEqual([[0, 'rgba(0, 0, 0, 0)'], [L.shade.foot, 'rgba(0, 0, 0, 0.84)'], [1, 'rgba(0, 0, 0, 0.92)']]);
            expect(g.calls.findIndex((call) => call[0] === 'text')).toBeGreaterThan(g.calls.lastIndexOf(foot));
            // As it was found.
            expect(g.calls[0]).toEqual(['save']);
            expect(g.calls[g.calls.length - 1]).toEqual(['restore']);
            expect(g.globalAlpha).toBe(0.37);
            expect(g.fillStyle).toBe('tomato');
        }
    });

    test('A LINE TOO LONG FOR THE PICTURE IS SET SMALLER, not cut off: the longest hour on an upright video', () => {
        const long = P.cardWords({ ...LOST, minutes: 24 * 60 + 12 * 60 - 13 }, 'Medium', W, C.site.title, C.share.url);
        const g = fakeContext();
        P.drawCard(g, 720, 1280, { ...long, ask: 'Can you make it all the way to morning without once letting the fire go out?' });
        const L = P.layoutCard(720, 1280);
        const ask = texts(g)[2];
        expect(sizeOf(ask[4])).toBeLessThan(L.ask.size);
        expect(ask[1].length * sizeOf(ask[4]) * 0.5).toBeLessThanOrEqual(L.most + 0.5);
        expect(ask[1].length * sizeOf(ask[4]) * 0.5).toBeGreaterThan(L.most * 0.98);
        // The sentence itself, at its longest hour and in letters as wide
        // as this fake's (wider than the serif's), gives up very little.
        expect(sizeOf(texts(g)[1][4])).toBeGreaterThan(L.line.size * 0.85);
        expect(texts(g)[1][1].length * sizeOf(texts(g)[1][4]) * 0.5).toBeLessThanOrEqual(L.most + 0.5);
        // A browser whose canvas has no letter spacing is set without it.
        const plain = fakeContext({ spacing: false });
        P.drawCard(plain, 720, 1280, long);
        expect(texts(plain)).toHaveLength(4);
        expect('letterSpacing' in plain).toBe(false);
    });

    test('WHILE SOMETHING IS HAPPENING IN A VIDEO only the name is on it, and over its face nothing at all', () => {
        const g = fakeContext();
        P.drawCard(g, 1280, 720, words, { only: 'title' });
        expect(texts(g).map((call) => call[1])).toEqual(['THE TREE LINE  ·  MEDIUM']);
        expect(rects(g)).toHaveLength(1);
        expect(rects(g)[0].slice(1, 5)).toEqual([0, 0, 1280, P.layoutCard(1280, 720).top]);
        // Nothing: not a word and not a shade.
        const bare = fakeContext();
        P.drawCard(bare, 1280, 720, words, { alpha: 0 });
        expect(bare.calls).toEqual([['save'], ['restore']]);
    });

    test('THE BLACK OF A LOST NIGHT is the whole picture, whatever the words are doing, and the words come up over it', () => {
        const dark = fakeContext();
        dark.globalAlpha = 0.5;
        P.drawCard(dark, 720, 1280, words, { alpha: 0, black: true });
        expect(dark.calls).toEqual([['save'], ['rect', 0, 0, 720, 1280, '#000', 1], ['restore']]);
        const coming = fakeContext();
        P.drawCard(coming, 720, 1280, words, { alpha: 0.4, black: true });
        expect(rects(coming)[0]).toEqual(['rect', 0, 0, 720, 1280, '#000', 1]);
        expect(texts(coming)).toHaveLength(4);
        for (const call of texts(coming)) expect(call[6]).toBe(0.4);
        // Never more than all of them, or less than none.
        const over = fakeContext();
        P.drawCard(over, 720, 1280, words, { alpha: 7 });
        expect(texts(over)[0][6]).toBe(1);
        const under = fakeContext();
        P.drawCard(under, 720, 1280, words, { alpha: -1 });
        expect(texts(under)).toHaveLength(0);
    });
});

describe('ITS FACE IS MOVED UP OUT OF THE WORDS (clearOf, frameClear, found in a still 2026-12-21: on a picture on its side the words lay across its mouth)', () => {
    const DEG = Math.PI / 180;
    /** A lens sixty degrees tall, narrowed as the stage narrows one: its
     *  tangent that many times as small. */
    const fovAt = (zoom) => 2 * Math.atan(Math.tan(30 * DEG) / zoom) / DEG;
    const frame = (zoom) => ({ yaw: 1.2, pitch: 0.11, zoom, dim: 0.19, sway: { x: 0.03, y: -0.31 }, figure: { x: 1, z: -1, pose: 'maw' } });

    test('how much of a picture its words leave clear: down to half way into their shade, and less of a picture on its side', () => {
        for (const [width, height] of SIZES) {
            const L = P.layoutCard(width, height);
            const clear = P.clearOf(width, height) * height;
            expect(clear).toBeGreaterThan(L.foot);
            expect(clear).toBeLessThan(L.line.y - L.line.size);
            expect(clear).toBeCloseTo((L.foot + L.line.y - L.line.size) / 2, 9);
        }
        expect(P.clearOf(1920, 1080)).toBeLessThan(P.clearOf(1080, 1920));
        expect(P.clearOf(1920, 1080)).toBeGreaterThan(0.55);
        expect(P.clearOf(1920, 1080)).toBeLessThan(0.7);
        expect(P.clearOf(1080, 1920)).toBeGreaterThan(0.75);
        expect(P.clearOf(1080, 1920)).toBeLessThan(0.85);
        // A video is laid out as a picture is.
        expect(P.clearOf(1280, 720)).toBeCloseTo(P.clearOf(1920, 1080), 12);
    });

    test('THE MIDDLE OF ITS FACE LANDS IN THE MIDDLE OF THE CLEAR PART, drawn that much smaller, AND THE FLASHLIGHT STAYS ON IT', () => {
        for (const clear of [P.clearOf(1920, 1080), P.clearOf(1080, 1920)]) {
            for (const zoom of E.face.frames.map((one) => one.zoom).filter((one) => one * clear >= 1)) {
                const G = frame(zoom);
                const out = P.frameClear(G, clear, fovAt);
                // Drawn `clear` times as large: what filled the picture
                // fills the part of it the words leave.
                expect(out.zoom).toBeCloseTo(zoom * clear, 12);
                // Where the point the frame aimed at now is: this far over
                // the middle of the picture, as a share of half its height.
                const half = Math.tan(fovAt(out.zoom) * DEG / 2);
                const over = Math.tan(G.pitch - out.pitch) / half;
                // The clear part is the top `clear` of the picture, and its
                // middle is `1 - clear` over the picture's.
                expect(over).toBeCloseTo(1 - clear, 9);
                expect(out.pitch).toBeLessThan(G.pitch);
                // The beam is where it was: the view went down, and its lean went up by as much.
                expect(out.pitch + out.sway.y).toBeCloseTo(G.pitch + G.sway.y, 12);
                expect(out.sway.x).toBe(G.sway.x);
                // WHAT WAS AT THE TOP EDGE OF THE PICTURE IS AT ITS TOP EDGE
                // STILL, near enough (a view tipped down sees a little
                // less above it than the sum says).
                const top = Math.atan(Math.tan(fovAt(zoom) * DEG / 2));
                const now = Math.tan(top + (G.pitch - out.pitch)) / half;
                expect(now).toBeGreaterThanOrEqual(1);
                expect(now).toBeLessThan(1.06);
                // Nothing else about the frame is touched, and the frame it was given is not.
                expect(out).toMatchObject({ yaw: G.yaw, dim: G.dim, figure: G.figure });
                expect(G).toEqual(frame(zoom));
            }
        }
        // The nearest of the face's frames is one of those, on either shape.
        expect(E.face.frames[C.share.picture.frame.lost].zoom * P.clearOf(1920, 1080)).toBeGreaterThan(1.1);
    });

    test('A VIEW IS NEVER DRAWN WIDER THAN ITS LENS: a frame that would need it is drawn at the lens\'s own width, and still moved up as far as that lens moves it', () => {
        const clear = P.clearOf(1920, 1080);
        const G = frame(1.25);
        expect(G.zoom * clear).toBeLessThan(1);
        const out = P.frameClear(G, clear, fovAt);
        expect(out.zoom).toBe(1);
        const over = Math.tan(G.pitch - out.pitch) / Math.tan(fovAt(1) * DEG / 2);
        expect(over).toBeCloseTo(1 - clear, 9);
        expect(out.pitch + out.sway.y).toBeCloseTo(G.pitch + G.sway.y, 12);
        // The morning's picture is such a frame on a picture on its side.
        expect(E.face.frames[C.share.picture.frame.won].zoom * clear).toBeLessThan(1);
        // A frame with no zoom and no lean of its own is still a frame.
        const bare = P.frameClear({ yaw: 0, pitch: 0 }, 0.8, fovAt);
        expect(bare.zoom).toBe(1);
        expect(bare.sway.x).toBe(0);
        expect(bare.sway.y).toBeCloseTo(-bare.pitch, 12);
        // And with nothing to clear, nothing moves.
        const same = P.frameClear(G, 1, fovAt);
        expect(same.pitch).toBeCloseTo(G.pitch, 12);
        expect(same.zoom).toBe(G.zoom);
    });
});
