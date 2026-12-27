// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * reel.js - a walk, handed on (2026-12-24): what is in a video of one and in
 * a picture, what they say, and the writing on them. PURE but for the 2D
 * context `draw...` is handed.
 *
 * Steve: "sharing is our best bet for going viral." So this is made for where
 * it will be seen. IT IS UPRIGHT, whatever the visitor's screen is, because
 * that is how it is watched. It says the one rule in the first second, so
 * that somebody who has never heard of the game knows what is about to go
 * wrong. It is over in about eleven seconds, and it ends on a dare.
 *
 * SOMEBODY WHO WAS CAUGHT:
 *   what they saw, with the rule over it
 *   THE TRAIL CAMERA (trailcam.js): the same moments, and what was behind
 *   its face, and the shriek
 *   black, and the dare
 * SOMEBODY WHO GOT HOME has their closest call from the trail camera, which is
 * most often the run for the door, and then THE DOOR SHUTTING on two of them,
 * and the dare. That there is anything after that is not in it, nor in the
 * picture, and nobody they send it to is told (tape.js `stop`). And somebody who
 * stops to look at a close call has that.
 *
 * NOTHING THAT IS WRITTEN IS WHERE AN APP PUTS ITS BUTTONS: the foot of the
 * frame and its right edge are left alone.
 */
import { clamp } from './walkground.min.js';

export const REEL = Object.freeze({
    size: Object.freeze({ width: 720, height: 1280 }), still: Object.freeze({ width: 1080, height: 1350 }), quality: 0.9,
    fps: 30, bitrate: 8000000, mobileBitrate: 5000000, file: 'the-tree-line', url: 'scenexp.com/nightmare',
    // Seconds: what they saw, the camera, black after a face, and the dare.
    saw: 2.6, cam: 4.3, black: 0.5, slate: 3, short: 1.4,
    // How long before it is over the camera gives way to the face, and how
    // long after a close call it stays. And how long before the door has shut,
    // and after.
    cut: 0.25, stays: 1.4, shuts: [1.9, 0.8]
});

export const REEL_WORDS = Object.freeze({
    title: 'The Tree Line',
    rule: { her: 'She moves only in the dark.', smile: 'It moves only in the light.', blind: 'It moves only when you do.' },
    // On a picture.
    seen: { her: 'She was right behind me.', smile: 'I looked at it too long.', blind: 'I took one more step.' },
    close: { her: 'She got this close.', smile: 'It got this close.', blind: 'It got this close.' },
    // On the last of a video.
    caught: { her: 'She got me', smile: 'It got me', blind: 'It heard me' },
    lit: ['before the first lantern.', 'with 1 lantern lit.', 'with 2 lanterns lit.', 'with 3 lanterns lit.', 'with 4 lanterns lit.', 'on the way home.'],
    home: 'I lit all five lanterns.',
    ask: { caught: 'Can you light all five?', home: (time) => `It took me ${time}. Can you beat it?`, close: 'Can you light all five?' },
    cam: (n) => `TRAIL CAM ${n}`
});

/** Minutes and seconds, as a clock has them: "6:05". */
export function clockOf(seconds) {
    const all = Math.max(0, Math.round(seconds));
    return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, '0')}`;
}

/** The hour on the camera's own clock, so far into a walk. They set out a
 *  little before midnight. */
export function stampOf(seconds) {
    const all = 23 * 3600 + 47 * 60 + 12 + Math.floor(Math.max(0, seconds));
    const hour = Math.floor(all / 3600) % 24;
    const two = (n) => String(n).padStart(2, '0');
    return `${((hour + 11) % 12) + 1}:${two(Math.floor(all / 60) % 60)}:${two(all % 60)} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** What is written about a walk: `{ rule, picture, line, ask, share }`.
 *  `result` is `{ kind, who, leg, time }`: `caught`, `home` or `close`. */
export function wordsOf({ kind, who, leg, time }) {
    const W = REEL_WORDS;
    const line = kind === 'home' ? W.home : kind === 'caught' ? `${W.caught[who]} ${W.lit[clamp(leg, 0, 5)]}` : W.close[who];
    const ask = kind === 'home' ? W.ask.home(clockOf(time)) : W.ask[kind];
    return {
        rule: who ? W.rule[who] : '', line, ask,
        picture: kind === 'caught' ? W.seen[who] : line,
        share: `${line} ${ask}`
    };
}

/**
 * What is in a video, shot by shot: `{ shots, total }`, each `{ kind, begin,
 * long }` and, for one with something in it, `strip` and the `from` and `to`
 * of it. `kind` is `saw`, `cam`, `face`, `black` or `slate`. `last` is the
 * end of the walk (tape.js) with `end`, when it ended, and `best` the
 * closest call of it. `shut` is when the door had shut, for somebody home. THEY
 * ARE TURNED TO IT (`onto`), whichever way they were looking: a wide picture had
 * it at one side, and this one is upright.
 */
export function planOf({ kind, last = null, best = null, end = 0, shut = null, face = 1.15 }, R = REEL) {
    const shots = [];
    const add = (name, strip, from, to, more = {}) => {
        const a = Math.max(from, strip.from);
        if (to - a >= R.short) shots.push({ kind: name, strip, from: a, to, long: to - a, ...more });
    };
    const both = (strip, to) => {
        // With too little tape for the two of them, the camera has it all.
        const split = to - strip.from >= R.cam + R.short ? to - R.cam : strip.from;
        add('saw', strip, split - R.saw, split);
        add('cam', strip, split, to);
    };
    if (kind === 'caught' && last) {
        both(last, end - R.cut);
        shots.push({ kind: 'face', strip: last, from: end, to: end + face, long: face });
        shots.push({ kind: 'black', long: R.black });
    } else if (kind === 'home') {
        if (best) add('cam', best, best.mark + R.stays - R.cam, Math.min(best.to, best.mark + R.stays));
        if (last && shut !== null) add('saw', last, shut - R.shuts[0], Math.min(last.to, shut + R.shuts[1]), { onto: { x: 0, z: last.place.woods.cabin.front } });
    } else if (best) both(best, Math.min(best.to, best.mark + R.stays));
    shots.push({ kind: 'slate', long: R.slate });
    let begin = 0;
    for (const shot of shots) {
        shot.begin = begin;
        begin += shot.long;
    }
    return { shots, total: begin };
}

/** Where a video is `t` seconds in: which shot, how far `into` it, and the
 *  moment `at` of the tape that is. `done` once it is over. */
export function reelAt(plan, t) {
    const time = Math.max(0, t);
    let i = plan.shots.length - 1;
    while (i > 0 && plan.shots[i].begin > time) i -= 1;
    const shot = plan.shots[i];
    const into = Math.min(shot.long, time - shot.begin);
    return { i, shot, into, at: shot.strip ? shot.from + into : null, done: time >= plan.total };
}

/** The moment a picture is of, `{ strip, from, at }`, or null. */
export function pictureAt({ kind, last, best, end, shut = null }) {
    if (kind === 'caught' && last) return { strip: last, from: Math.max(last.from, end - 1.4), at: Math.max(last.from, end - 0.3) };
    if (best) return { strip: best, from: Math.max(best.from, best.mark - 0.2), at: Math.min(best.to, best.mark + 0.7) };
    if (!last) return null;
    // (Nothing ever came near them. Two of them were at the door, all the same.)
    const at = Math.min(last.to, shut === null ? end : shut - 0.4);
    return { strip: last, from: Math.max(last.from, at - 1.4), at };
}

export const fileOf = (kind, extension, R = REEL) => `${R.file}-${kind}.${extension}`;

// ---- What is written on it ------------------------------------------------------------

const SERIF = '"Hoefler Text", "Iowan Old Style", "Palatino Linotype", Georgia, serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const MONO = 'ui-monospace, Menlo, Consolas, "Courier New", monospace';
const INK = Object.freeze({ line: '#f4f7fb', ask: '#d3dbe6', ember: '#f0b478' });

/** Words in the middle, as large as `size` and never wider than `most`, on
 *  as many lines as that takes. `y` is where the first one's feet are.
 *  Returns where the next line's would be. */
export function writeLines(g, words, x, y, size, most, family, weight = 400) {
    g.font = `${weight} ${size.toFixed(1)}px ${family}`;
    const lines = [''];
    for (const word of words.split(' ')) {
        const longer = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
        if (lines[lines.length - 1] && g.measureText(longer).width > most) lines.push(word);
        else lines[lines.length - 1] = longer;
    }
    lines.forEach((line, i) => g.fillText(line, x, y + i * size * 1.16));
    return y + lines.length * size * 1.16;
}

/** A speckle to lay over a night camera's picture: gray noise, made once. */
export function grainPixels(side, random = Math.random) {
    const pixels = new Uint8ClampedArray(side * side * 4);
    for (let i = 0; i < side * side; i++) {
        const v = Math.floor(random() * 256);
        pixels.set([v, v, v, 255], i * 4);
    }
    return pixels;
}

function shade(g, width, from, to, dark) {
    const fade = g.createLinearGradient(0, from, 0, to);
    fade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    fade.addColorStop(0.3, `rgba(0, 0, 0, ${dark})`);
    fade.addColorStop(0.7, `rgba(0, 0, 0, ${dark})`);
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = fade;
    g.fillRect(0, from, width, to - from);
}

/** What a night camera makes of a picture: no color, a little green, dark at
 *  the corners, and speckled. And its own line across the top. */
export function drawCam(g, width, height, { grain = null, stamp = '', number = 1, slip = [0, 0] } = {}) {
    g.save();
    g.globalCompositeOperation = 'saturation';
    g.fillStyle = 'hsl(0, 0%, 50%)';
    g.fillRect(0, 0, width, height);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = '#d4eed9';
    g.fillRect(0, 0, width, height);
    if (grain) {
        g.globalCompositeOperation = 'overlay';
        g.globalAlpha = 0.16;
        const tile = grain.width * 2;
        for (let y = -slip[1] * tile; y < height; y += tile) for (let x = -slip[0] * tile; x < width; x += tile) g.drawImage(grain, x, y, tile, tile);
        g.globalAlpha = 1;
    }
    g.globalCompositeOperation = 'source-over';
    const corner = g.createRadialGradient(width / 2, height * 0.48, Math.min(width, height) * 0.36, width / 2, height * 0.48, Math.hypot(width, height) * 0.56);
    corner.addColorStop(0, 'rgba(0, 0, 0, 0)');
    corner.addColorStop(1, 'rgba(0, 0, 0, 0.7)');
    g.fillStyle = corner;
    g.fillRect(0, 0, width, height);
    const unit = width / 100;
    g.fillStyle = 'rgba(0, 0, 0, 0.72)';
    g.fillRect(0, height * 0.075, width, unit * 7.2);
    g.fillStyle = '#e9f5ea';
    g.textBaseline = 'middle';
    g.font = `600 ${(unit * 3.5).toFixed(1)}px ${MONO}`;
    const middle = height * 0.075 + unit * 3.7;
    g.textAlign = 'left';
    g.fillText(REEL_WORDS.cam(number), unit * 5, middle);
    g.textAlign = 'right';
    g.fillText(stamp, width - unit * 5, middle);
    g.restore();
}

/** One line over the picture, near its top: the rule, or what it is of. */
export function drawOver(g, width, height, words, { alpha = 1, at = 0.25, size = 8.4 } = {}) {
    if (!words || alpha <= 0) return;
    const unit = width / 100;
    g.save();
    g.globalAlpha = Math.min(1, alpha);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    shade(g, width, height * at - unit * 22, height * at + unit * 24, 0.62);
    g.fillStyle = INK.line;
    writeLines(g, words, width / 2, height * at, unit * size, width * 0.82, SERIF);
    g.restore();
}

/** The dare, over whatever is there or over black. `alpha` is how much of
 *  it is there. */
export function drawSlate(g, width, height, words, { alpha = 1, black = false, url = REEL.url } = {}) {
    const unit = width / 100;
    g.save();
    g.fillStyle = black ? '#000' : `rgba(0, 0, 0, ${(0.82 * alpha).toFixed(3)})`;
    g.fillRect(0, 0, width, height);
    g.globalAlpha = alpha;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const x = width / 2;
    g.fillStyle = INK.ember;
    g.font = `600 ${(unit * 3.6).toFixed(1)}px ${SANS}`;
    g.fillText(REEL_WORDS.title.toUpperCase(), x, height * 0.33);
    g.fillStyle = INK.line;
    let y = writeLines(g, words.line, x, height * 0.33 + unit * 15, unit * 9.4, width * 0.84, SERIF);
    g.fillStyle = INK.ask;
    y = writeLines(g, words.ask, x, y + unit * 2.5, unit * 5.2, width * 0.8, SANS);
    g.fillStyle = INK.ember;
    writeLines(g, url, x, y + unit * 6, unit * 5, width * 0.86, SANS, 600);
    g.restore();
}

/** What is written on a picture: what it is of, and across its foot where to
 *  go and find out. */
export function drawPicture(g, width, height, words, { url = REEL.url } = {}) {
    const unit = width / 100;
    drawOver(g, width, height, words.picture, { at: 0.225, size: 8 });
    g.save();
    const foot = g.createLinearGradient(0, height - unit * 34, 0, height);
    foot.addColorStop(0, 'rgba(0, 0, 0, 0)');
    foot.addColorStop(0.45, 'rgba(0, 0, 0, 0.8)');
    foot.addColorStop(1, 'rgba(0, 0, 0, 0.92)');
    g.fillStyle = foot;
    g.fillRect(0, height - unit * 34, width, unit * 34);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = INK.line;
    writeLines(g, words.ask, width / 2, height - unit * 12, unit * 5, width * 0.9, SANS);
    g.fillStyle = INK.ember;
    writeLines(g, `${REEL_WORDS.title}  ·  ${url}`, width / 2, height - unit * 5, unit * 3.8, width * 0.94, SANS, 600);
    g.restore();
}
