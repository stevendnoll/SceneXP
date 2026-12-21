// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * postcard.js - The night, handed on (config `share`, 2026-12-21): what a
 * picture and a video of a night say, how long a video is and what is in
 * each second of it, and the words written over both.
 *
 * Steve: "Would it be possible to generate shareable images, and maybe even
 * shareable videos? The most shareable video would be if the user
 * dies/loses."
 *
 * Nothing here knows the scene, the page or a browser but the one thing
 * `drawCard` is handed: a canvas's 2D context, which a test hands in as a
 * fake. The page (main.js) stages the scene for each moment `clipAt` names,
 * copies the frame it drew onto a canvas of its own, and calls `drawCard`
 * to write on it. The recording is the shared recorder part's and the
 * handing over the shared share-file part's.
 *
 * NOTHING IS UPLOADED. Both are made on the device from the scene itself.
 *
 * A VIDEO OF A LOST NIGHT IS WHAT THE VISITOR WAS SHOWN, and nothing made
 * up for it: the camp as it was, the lights out, its face three times with
 * the shriek (finale.js `faceAt`, the same clock), black, and then two
 * sentences. Whoever is sent it gets the fright the visitor got.
 */
import { fill, clockWords } from './ending.min.js';
import { burnEnd } from './pyre.min.js';

const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

/** The serif the cards' titles are set in, and the face for everything
 *  else. (A canvas is given a family by name, as a stylesheet is.) */
export const CARD_FONTS = Object.freeze({
    serif: '"Hoefler Text", "Iowan Old Style", "Palatino Linotype", Georgia, serif',
    sans: 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif'
});

/** What the words are written in: the cards' own colors. */
export const CARD_INK = Object.freeze({ line: '#f1f5f9', ask: '#c8d3e0', ember: '#e8a35c' });

/** How dark the shade under the words is, as a share of black: where the
 *  words are, and at the picture's edge. On pure white, the faintest of
 *  the three inks still reads at better than seven to one. */
export const CARD_SHADE = Object.freeze({ words: 0.84, edge: 0.92 });

/**
 * How big a picture or a video is, `{ width, height }` in pixels, for a
 * view `aspect` wide for its height: TURNED THE WAY THE VISITOR'S VIEW IS,
 * so a phone held upright makes an upright one. `size` is `{ long, short }`.
 */
export function sizeFor(aspect, size) {
    return aspect >= 1 ? { width: size.long, height: size.short } : { width: size.short, height: size.long };
}

/**
 * The words written on a picture and a video: `{ title, level, line, ask,
 * url }`. `result` is the night's (ending.js `resultOf`), `name` its
 * difficulty as it is shown, `words` the config's `words.share`, `title`
 * the scene's and `url` the address as a person would type it.
 */
export function cardWords(result, name, words, title, url) {
    const key = result.won ? 'won' : 'lost';
    return {
        title: String(title),
        level: String(name),
        line: fill(words.line[key], { clock: clockWords(result.minutes) }),
        ask: words.ask[key],
        url: String(url)
    };
}

/** What a screen reader is told a picture is: what it shows, and then the
 *  two sentences written on it. */
export function seenWords(result, card, words) {
    return `${words.seen[result.won ? 'won' : 'lost']} ${card.line} ${card.ask}`;
}

/** "1 second", "8 seconds". */
export function secondsWords(seconds) {
    const whole = Math.max(0, Math.round(seconds));
    return `${whole} ${whole === 1 ? 'second' : 'seconds'}`;
}

/** What a saved picture or video is called. */
export function fileName(base, result, extension) {
    return `${base}-${result.won ? 'morning' : 'night'}.${extension}`;
}

/**
 * A video's plan, `{ kind, lead, show, slate, fade, total }`, all seconds.
 * `count` is how many of them were standing at first light, `E` the
 * config's `ending` and `K` its `share.clip`.
 *
 *   lost   `lead` of the camp, then the face on finale.js's own clock until
 *          its black and `dark` more, then the words
 *   won    no lead: the day comes up at once and they burn (pyre.js), with
 *          `after` seconds of a camp with nobody in it, then the words over
 *          that. With nobody left to burn the day is watched for `empty`.
 */
export function clipPlan(result, count, E, K) {
    if (result.won) {
        const show = count > 0 ? burnEnd(count, E.won.burn) + K.after : K.empty;
        return { kind: 'won', lead: 0, show, slate: K.slate, fade: K.fade, total: show + K.slate };
    }
    const show = E.face.black + K.dark;
    return { kind: 'lost', lead: K.lead, show, slate: K.slate, fade: K.fade, total: K.lead + show + K.slate };
}

/**
 * The moment `t` seconds into a video with `plan`. Returns:
 *   part    'lead' (the camp before), 'face' or 'burn' (what happened), or
 *           'slate' (the words)
 *   at      seconds into that part
 *   words   how much of the words is there, 0 to 1
 *   done    the video is over
 */
export function clipAt(t, plan) {
    const time = Number.isFinite(t) ? Math.max(0, t) : 0;
    const slate = plan.lead + plan.show;
    if (time >= slate) {
        return { part: 'slate', at: time - slate, words: smooth(0, plan.fade, time - slate), done: time >= plan.total };
    }
    if (time < plan.lead) return { part: 'lead', at: time, words: 0, done: false };
    return { part: plan.kind === 'won' ? 'burn' : 'face', at: time - plan.lead, words: 0, done: false };
}

/** Whole seconds of a video still to make. */
export function secondsLeft(t, plan) {
    return Math.max(0, Math.ceil(plan.total - Math.max(0, t)));
}

/**
 * Where each line of the words sits in a picture `width` by `height`, and
 * how big: `{ pad, most, top, foot, title, line, ask, url }`. Everything is
 * a share of the picture's SHORT side, so an upright one and one on its
 * side are set alike, and all of it is at the left, clear of a face in the
 * middle of an upright picture's upper two thirds.
 *
 *   top, foot   the two shades the words sit on: down from the top edge
 *               to `top`, and from `foot` down to the bottom edge
 *   shade       how far down each shade it is as dark as it gets, 0 to 1:
 *               under the title's feet in the top one, and at the head of
 *               the sentence in the bottom one, so every word is on the
 *               dark of it
 *   title       the scene's name and the difficulty, small, at the top
 *   line        the sentence, in the cards' serif
 *   ask, url    the question under it, and the address under that
 */
export function layoutCard(width, height) {
    const unit = Math.min(width, height) / 100;
    const pad = unit * 6;
    const url = { x: pad, y: height - pad, size: unit * 3.1, spacing: unit * 0.35 };
    const ask = { x: pad, y: url.y - unit * 6.4, size: unit * 4.4 };
    const line = { x: pad, y: ask.y - unit * 7.4, size: unit * 8.6 };
    const title = { x: pad, y: pad + unit * 2.4, size: unit * 2.5, spacing: unit * 0.75 };
    const top = pad + unit * 12;
    const foot = line.y - line.size - unit * 16;
    return {
        pad,
        most: width - pad * 2,
        top,
        foot,
        shade: { top: (title.y + unit) / top, foot: (line.y - line.size - foot) / (height - foot) },
        title,
        line,
        ask,
        url
    };
}

/**
 * How much of a picture's height its words leave clear, from the top, 0 to
 * 1: down to half way into the shade they sit on. A picture on its side
 * has less of it than an upright one, since the words are as big on both.
 */
export function clearOf(width, height) {
    const L = layoutCard(width, height);
    return (L.foot + L.line.y - L.line.size) / 2 / height;
}

/**
 * A FRAME OF ITS FACE, MOVED UP OUT OF THE WORDS. `frame` is finale.js
 * `faceFrame`'s, which aims the view at the middle of its face and fills
 * the whole picture with it. A picture has words across its foot, so the
 * same frame is drawn `clear` times as large, and what filled the picture
 * now fills the part of it the words leave. The view is then tipped down
 * until the middle of its face is in the middle of that part. THE
 * FLASHLIGHT STAYS ON IT: its lean is from the line of sight, so it is
 * leaned up by as much as the view went down.
 *
 * `fovAt(zoom)` is the view's whole height in degrees at a zoom, for this
 * picture's shape (stage.js). A view cannot be drawn wider than its lens,
 * so where `clear` would ask for that the picture is drawn at the lens's
 * own width and its face is a little larger than the clear part: still
 * moved up, as far as that lens moves it.
 *
 * (Found in a still, 2026-12-21: on a picture on its side the words lay
 * across its mouth.)
 */
export function frameClear(frame, clear, fovAt) {
    const zoom = Math.max(1, (frame.zoom || 1) * clear);
    const down = Math.atan((1 - clear) * Math.tan(fovAt(zoom) * Math.PI / 360));
    const sway = frame.sway || { x: 0, y: 0 };
    return { ...frame, zoom, pitch: frame.pitch - down, sway: { x: sway.x, y: sway.y + down } };
}

/** Write one line, no wider than `most`: set smaller if it would be. */
function write(g, text, at, most, family, weight = 400) {
    let size = at.size;
    // Spacing is not on every browser's canvas. Where it is not, the words
    // are set a little closer and nothing else is different.
    if ('letterSpacing' in g) g.letterSpacing = `${(at.spacing || 0).toFixed(2)}px`;
    g.font = `${weight} ${size.toFixed(2)}px ${family}`;
    const wide = g.measureText(text).width;
    if (wide > most && wide > 0) {
        size *= most / wide;
        if ('letterSpacing' in g) g.letterSpacing = `${((at.spacing || 0) * most / wide).toFixed(2)}px`;
        g.font = `${weight} ${size.toFixed(2)}px ${family}`;
    }
    g.fillText(text, at.x, at.y);
    return size;
}

/**
 * Write the words over a picture: on `g`, a canvas's 2D context, `width` by
 * `height`. `words` is `cardWords`'s.
 *
 *   alpha   how much of them is there, 0 to 1 (a video's come up)
 *   only    'title' writes the scene's name and nothing else: what a video
 *           carries while something is happening in it
 *   black   lay black over the picture first: the dark of a lost night
 *
 * The context is left as it was found.
 */
export function drawCard(g, width, height, words, { alpha = 1, only = null, black = false } = {}) {
    const L = layoutCard(width, height);
    g.save();
    if (black) {
        g.globalAlpha = 1;
        g.fillStyle = '#000';
        g.fillRect(0, 0, width, height);
    }
    const share = Math.min(1, Math.max(0, alpha));
    if (share > 0) {
        g.globalAlpha = share;
        g.textAlign = 'left';
        g.textBaseline = 'alphabetic';
        // THE WORDS SIT ON A SHADE, dark enough to read on the brightest
        // thing either can show: a morning's sky, or a face in a flashlight.
        // (A morning's video has the day's own sky behind its title.)
        const top = g.createLinearGradient(0, 0, 0, L.top);
        top.addColorStop(0, `rgba(0, 0, 0, ${CARD_SHADE.edge})`);
        top.addColorStop(L.shade.top, `rgba(0, 0, 0, ${CARD_SHADE.words})`);
        top.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.fillStyle = top;
        g.fillRect(0, 0, width, L.top);
        if (only !== 'title') {
            const foot = g.createLinearGradient(0, L.foot, 0, height);
            foot.addColorStop(0, 'rgba(0, 0, 0, 0)');
            foot.addColorStop(L.shade.foot, `rgba(0, 0, 0, ${CARD_SHADE.words})`);
            foot.addColorStop(1, `rgba(0, 0, 0, ${CARD_SHADE.edge})`);
            g.fillStyle = foot;
            g.fillRect(0, L.foot, width, height - L.foot);
        }
        g.fillStyle = CARD_INK.ember;
        write(g, `${words.title}  ·  ${words.level}`.toUpperCase(), L.title, L.most, CARD_FONTS.sans, 600);
        if (only !== 'title') {
            g.fillStyle = CARD_INK.line;
            write(g, words.line, L.line, L.most, CARD_FONTS.serif);
            g.fillStyle = CARD_INK.ask;
            write(g, words.ask, L.ask, L.most, CARD_FONTS.sans);
            g.fillStyle = CARD_INK.ember;
            write(g, words.url, L.url, L.most, CARD_FONTS.sans, 600);
        }
    }
    g.restore();
}
