// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * walkshare.js - "See what the trail camera saw" (2026-12-24): the card with
 * the video on it, and the video being made. What is in one is reel.js's,
 * from the tape (tape.js), seen by the trail camera (trailcam.js) with the
 * visitor in it (bodyview.js). The walk (walkplay.js) draws every frame of
 * it with `paint`, the same as it draws its own.
 *
 * IT IS MADE WHILE IT IS WATCHED. Opening the card plays it, with its sound,
 * and that is the recording: by the time it has been seen it is a file.
 * There is no button to make one, because nobody who has just been
 * frightened wants to fill in a form. The picture is ready before that.
 *
 * NOTHING IS UPLOADED. Both are made on the device, and go where the visitor
 * sends them: the shared recorder and share-file parts do that, as they do
 * for Derby Day and X's and O's.
 */
import { canRecord, pickMime, extensionOf, startRecording } from '../../shared/js/recorder-1.0.0.min.js';
import { shareFile, canShareFiles, saveFile } from '../../shared/js/sharefile-1.0.0.min.js';
import { installShare, shareUrl } from '../../shared/js/share-1.0.0.min.js';
import { ghostAt } from './tape.min.js';
import { isThere } from './walkers.min.js';
import { placeCam, chaseCam } from './trailcam.min.js';
import { createBody } from './bodyview.min.js';
import {
    REEL, wordsOf, planOf, reelAt, pictureAt, fileOf, stampOf, grainPixels, drawCam, drawOver, drawSlate, drawPicture
} from './reel.min.js';

export const SHARE_WORDS = Object.freeze({
    title: { caught: 'What the trail camera saw', home: 'What the trail camera saw', close: 'Your closest call' },
    loading: 'Getting the camera down from its tree.',
    playing: 'Playing it back, and saving it as it plays.',
    watching: 'Playing it back.',
    ready: 'Your video is ready.', silent: 'Your video is ready. This browser saved it without sound.',
    picture: 'Your picture is ready.',
    noVideo: 'This browser could not save the video. Your picture is ready.',
    stopped: 'The video stopped when you left this page.',
    none: 'This browser could not make either one. You are welcome to share the link.',
    video: { share: 'Share the video', save: 'Save the video', wait: 'Saving the video', again: 'Play it back again' },
    still: { share: 'Share the picture', save: 'Save the picture' },
    saved: 'Saved to your downloads. It is ready to post.', shared: 'Shared. Thank you for passing it on.',
    seen: (words) => `A picture from a trail camera in the woods at night. ${words.picture} ${words.ask}`,
    clip: (words) => `A video of your walk. ${words.line} ${words.ask}`
});

/** How long the words are on, and how they come and go. */
const RULE = { from: 0.15, fade: 0.35 };

/** How many moments before one there are, for them to be in the middle of a step
 *  in it, thirty to a second. */
const LEAD = 36;

/**
 * The card, wired and shut. `el` is the page's elements, `paint(ghost, shot)`
 * draws a moment of the tape on the stage, `sound` is what of it is heard
 * (`{ start, play(strip, from, to), cut, stop }`), and `still` a visitor who
 * asks for less motion, who is told what is happening and not shown it. `ping`
 * tells the usage log (pings.js) what was done, and never what is in it.
 * Returns `{ open(result), close, frame(delta), isBusy, isOpen, state, hide,
 * release }`.
 */
export function createWalkShare({
    doc, win = typeof window === 'undefined' ? null : window, el, stage, paint, sound, signal, mobile = false, still = false, title = '', body = createBody(stage.scene), ping = () => {}, random = Math.random
}) {
    const W = SHARE_WORDS;
    let grain = null;
    // What is up: `{ result, words, plan, cams, canvas, blob, video, ... }`.
    let made = null;
    // And being made: `{ t, g, out, rec, before }`.
    let clip = null;
    // Who was out there in the last of it that was drawn.
    let shown = [];
    let open = false;

    const text = (id, words) => { if (el[id]) el[id].textContent = words; };
    const says = (words) => { text('walk-share-status', words); };

    /** The speckle, once. */
    function grained() {
        if (grain) return grain;
        const side = 160;
        const canvas = doc.createElement('canvas');
        canvas.width = side;
        canvas.height = side;
        const g = canvas.getContext && canvas.getContext('2d');
        if (!g || !g.createImageData || !g.putImageData) return null;
        const data = g.createImageData(side, side);
        if (!data || !data.data || !data.data.set) return null;
        data.data.set(grainPixels(side, random));
        g.putImageData(data, 0, 0);
        grain = canvas;
        return grain;
    }

    /** One moment, drawn on `g` with what is written on it. `cam` is a place
     *  (trailcam.js), `true` for over their shoulder, or null for their eyes,
     *  which are turned `onto` something if there is anything they should see.
     *  (`fresh`, and there was nothing drawn just before it: whoever is out there
     *  has been walking all the same.) */
    function shoot(g, size, strip, at, { cam = null, face = null, onto = null, fresh = false } = {}) {
        const ghost = ghostAt(strip, at);
        if (onto) Object.assign(ghost.me, { yaw: Math.atan2(onto.x - ghost.me.x, ghost.me.z - onto.z), pitch: 0 });
        const from = cam === true ? chaseCam(ghost) : cam;
        shown = Object.values(ghost.figures).filter(isThere).map(({ who }) => who);
        if (from) body.show(ghost);
        else body.hide();
        paint(ghost, { cam: from, face, lead: fresh ? Array.from({ length: LEAD }, (_, i) => ghostAt(strip, at - (LEAD - i) / 30)) : [] });
        g.drawImage(el.canvas, 0, 0, size.width, size.height);
        if (from) drawCam(g, size.width, size.height, { grain: grained(), stamp: stampOf(ghost.time), number: ghost.leg + 1, slip: [random(), random()] });
    }

    /** The scene is the visitor's again. */
    function putBack() {
        body.hide();
        stage.frameAs(null);
        paint(null);
    }

    function buttons() {
        const S = made;
        const video = el['walk-share-video-btn'];
        const picture = el['walk-share-picture-btn'];
        if (!S || !video || !picture) return;
        const ready = Boolean(S.video);
        video.classList.toggle('hidden', !S.mime);
        const waits = !ready && !S.stopped;
        // (A button that goes dim under whoever pressed it takes the focus with it.)
        if (waits && doc.activeElement === video && el['walk-share-done-btn']) el['walk-share-done-btn'].focus();
        video.disabled = waits;
        video.textContent = S.stopped ? W.video.again : ready ? (canShareFiles(S.video.blob.type) ? W.video.share : W.video.save) : W.video.wait;
        picture.classList.toggle('hidden', !S.canvas);
        picture.textContent = canShareFiles('image/jpeg') ? W.still.share : W.still.save;
        // (One filled button: the video, unless there will not be one.)
        for (const [button, filled] of [[video, Boolean(S.mime)], [picture, !S.mime]]) {
            button.classList.toggle('nm-primary', filled);
            button.classList.toggle('nm-quiet', !filled);
        }
    }

    function put(node) {
        const at = el['walk-share-stage'];
        if (!at) return;
        at.textContent = '';
        if (node) at.appendChild(node);
    }

    function takePicture(S) {
        const moment = pictureAt(S.result);
        const canvas = doc.createElement('canvas');
        const size = REEL.still;
        canvas.width = size.width;
        canvas.height = size.height;
        const g = canvas.getContext ? canvas.getContext('2d') : null;
        if (!moment || !g) return;
        try {
            stage.frameAs(size);
            const cam = placeCam(moment.strip, { from: moment.from, to: moment.at, aspect: size.width / size.height });
            shoot(g, size, moment.strip, moment.at, { cam: cam || true, fresh: true });
            drawPicture(g, size.width, size.height, S.words);
            canvas.setAttribute('role', 'img');
            canvas.setAttribute('aria-label', W.seen(S.words));
            S.canvas = canvas;
            // (Pressed now, since a phone opens its sheet only straight from
            // a press, and this takes a moment.)
            if (canvas.toBlob) canvas.toBlob((blob) => { S.blob = blob; }, 'image/jpeg', REEL.quality);
        } catch (e) {
            S.canvas = null;
        }
    }

    // ---- The video ------------------------------------------------------------------

    function begin(S, tracks) {
        const out = doc.createElement('canvas');
        const { size } = REEL;
        out.width = size.width;
        out.height = size.height;
        out.setAttribute('aria-hidden', 'true');
        const g = out.getContext ? out.getContext('2d') : null;
        if (!g) return false;
        clip = { S, g, out, t: 0, i: -1, rec: null, heard: null, left: -1 };
        S.silent = !tracks.length;
        stage.frameAs(size);
        if (still) {
            // Recorded over the picture, unseen.
            out.classList.add('is-unseen');
            put(S.canvas);
            if (el['walk-share-stage']) el['walk-share-stage'].appendChild(out);
        } else put(out);
        // THE FIRST FRAME IS PAINTED BEFORE THE CANVAS IS CAPTURED (the
        // shared recorder part's note).
        step(0);
        if (!S.mime) return true;
        try {
            const stream = out.captureStream(REEL.fps);
            for (const track of tracks) stream.addTrack(track);
            const rec = startRecording(stream, S.mime, { bitrate: mobile ? REEL.mobileBitrate : REEL.bitrate, win });
            clip.rec = rec;
            const mine = clip;
            rec.done.then((blob) => finished(S, blob, mine)).catch(() => { if (made === S && !mine.stopped) failed(S); });
        } catch (e) {
            // (It is still worth watching.)
            S.mime = '';
        }
        return true;
    }

    /** One frame of it, `delta` seconds on. */
    function step(delta) {
        const { S, g } = clip;
        const { width, height } = REEL.size;
        clip.t += delta;
        const { i, shot, into, at, done } = reelAt(S.plan, clip.t);
        const entered = i !== clip.i;
        clip.i = i;
        if (shot.strip) {
            const running = !entered && clip.heard !== null;
            // A cut to another time is a cut in the sound of it as well.
            if (entered && clip.heard !== null && Math.abs(at - clip.heard) > 0.3) sound.cut();
            const from = running || (clip.heard !== null && Math.abs(at - clip.heard) <= 0.3) ? clip.heard : at - 1e-3;
            sound.play(shot.strip, from, at);
            clip.heard = at;
            shoot(g, REEL.size, shot.strip, at, { cam: shot.kind === 'cam' ? S.cams.get(shot) : null, face: shot.kind === 'face' ? into : null, onto: shot.onto || null, fresh: entered });
        } else {
            if (entered) sound.cut();
            clip.heard = null;
            sound.play(null);
        }
        // The rule is over the first of it, while there is time to read it.
        if (i === 0 && shot.strip) {
            const gone = shot.long - RULE.fade;
            drawOver(g, width, height, S.words.rule, { alpha: Math.min(1, (into + RULE.from) / RULE.fade) * (into > gone ? Math.max(0, 1 - (into - gone) / RULE.fade) : 1) });
        }
        if (shot.kind === 'black') {
            g.fillStyle = '#000';
            g.fillRect(0, 0, width, height);
        }
        if (shot.kind === 'slate') {
            if (entered && S.result.kind !== 'caught') clip.under = true;
            // (Over the last thing that was seen, going dark, or over black.)
            drawSlate(g, width, height, S.words, { alpha: Math.min(1, into / 0.4 + 0.02), black: !clip.under || into > 0.8 });
        }
        if (done) end();
    }

    /** The last frame is in, or it was stopped. */
    function end(stopped = false) {
        if (!clip) return;
        const one = clip;
        clip = null;
        one.stopped = stopped;
        sound.stop();
        putBack();
        if (one.rec) {
            try { one.rec.recorder.stop(); } catch (e) { /* already stopped */ }
        } else if (!stopped) failed(one.S);
    }

    function failed(S) {
        S.mime = '';
        put(S.canvas);
        buttons();
        says(S.canvas ? W.noVideo : W.none);
        focus();
    }

    /** It is a file: played again on the card, ready to go. */
    function finished(S, blob, one) {
        if (made !== S || one.stopped) return;
        if (!blob || !blob.size) {
            failed(S);
            return;
        }
        const player = doc.createElement('video');
        S.video = { blob, name: fileOf(S.result.kind, extensionOf(blob.type || S.mime)), url: win.URL.createObjectURL(blob), player };
        player.src = S.video.url;
        player.muted = true;
        player.loop = true;
        player.controls = true;
        player.playsInline = true;
        player.setAttribute('playsinline', '');
        player.setAttribute('aria-label', W.clip(S.words));
        player.autoplay = !still;
        put(player);
        if (!still && typeof player.play === 'function') {
            const playing = player.play();
            if (playing && typeof playing.catch === 'function') playing.catch(() => {});
        }
        buttons();
        says(S.silent ? W.silent : W.ready);
        focus();
    }

    /** On to the button there is to press, if they are not on one. */
    function focus() {
        if (!open) return;
        const first = el[made && made.video ? 'walk-share-video-btn' : made && made.canvas ? 'walk-share-picture-btn' : 'walk-share-done-btn'];
        const now = doc.activeElement;
        if (first && first.focus && (!now || now === doc.body || now === el['walk-share-done-btn'])) first.focus();
    }

    async function handOn(called, one) {
        const S = made;
        const how = await shareFile(one.blob, one.name, { title, text: `${S.words.share} ${shareUrl()}` });
        if (how === 'unavailable') {
            if (!one.url) one.url = win.URL.createObjectURL(one.blob);
            saveFile(one.url, one.name);
            says(W.saved);
        } else if (how === 'shared') says(W.shared);
        ping(called, { kind: S.result.kind, outcome: how === 'unavailable' ? 'saved' : how });
    }

    const on = (id, go) => { if (el[id]) el[id].addEventListener('click', go, { signal }); };
    on('walk-share-video-btn', () => {
        if (made && made.stopped) show(made.result);
        else if (made && made.video) handOn('clip-share', made.video);
    });
    on('walk-share-picture-btn', () => {
        if (!made || !made.blob) return;
        made.picture = made.picture || { blob: made.blob, name: fileOf(made.result.kind, 'jpg'), url: '' };
        handOn('image-share', made.picture);
    });
    installShare(el['walk-share-link-btn'], () => ({ title, text: made ? made.words.share : '' }), {
        status: el['walk-share-status'], signal,
        onShare: (how) => ping('share', { kind: how, outcome: made ? made.result.kind : '' })
    });

    /** Let go of what was made, and the addresses the browser gave it. */
    function release() {
        end(true);
        if (!made) return;
        for (const one of [made.video, made.picture]) if (one && one.url) win.URL.revokeObjectURL(one.url);
        put(null);
        made = null;
    }

    /** The card is up. `result` is reel.js's: `{ kind, who, leg, time, last,
     *  best, end, shut }`, the same one again for the same card again. */
    async function show(result) {
        open = true;
        if (made && made.result === result && (made.video || !made.mime)) {
            put(made.video ? made.video.player : made.canvas);
            buttons();
            focus();
            return;
        }
        release();
        ping('clip-start', { kind: result.kind });
        const mime = canRecord(win) ? pickMime((type) => win.MediaRecorder.isTypeSupported(type)) : '';
        const S = { result, words: wordsOf(result), plan: planOf(result), cams: new Map(), canvas: null, blob: null, video: null, mime, silent: false };
        made = S;
        text('walk-share-title', W.title[result.kind]);
        says(W.loading);
        buttons();
        // (Straight from the press: a browser lets a page make a sound
        // only then, and a moment later is too late.)
        const tracks = sound.start();
        await body.ready();
        if (made !== S || !open) {
            if (!clip) sound.stop();
            return;
        }
        const avatar = el['walk-share-avatar'];
        if (avatar) avatar.classList.toggle('hidden', body.own());
        for (const shot of S.plan.shots) if (shot.kind === 'cam') S.cams.set(shot, placeCam(shot.strip, { from: shot.from, to: shot.to, aspect: REEL.size.width / REEL.size.height }) || true);
        takePicture(S);
        put(S.canvas);
        buttons();
        if (!begin(S, tracks)) {
            sound.stop();
            putBack();
            failed(S);
            return;
        }
        // (A browser that cannot save one still plays it.)
        buttons();
        says(S.mime ? W.playing : W.watching);
    }

    return {
        isBusy: () => Boolean(clip),
        isOpen: () => open,
        release,
        open: show,
        /** Back to the walk's own card. A video half made is let go. */
        close() {
            open = false;
            if (clip) release();
            else if (made && made.video && made.video.player.pause) made.video.player.pause();
        },
        /** Nobody is drawing a tab nobody is looking at. */
        hide() {
            if (!clip) return;
            const { S } = clip;
            end(true);
            S.stopped = true;
            put(S.canvas);
            buttons();
            says(W.stopped);
        },
        frame(delta) { if (clip) step(delta); },
        dispose() {
            release();
            body.dispose();
        },
        state: () => (made ? {
            open, busy: Boolean(clip), t: clip ? clip.t : null, shot: clip && clip.i >= 0 ? made.plan.shots[clip.i].kind : null, shown, kind: made.result.kind, line: made.words.line, ask: made.words.ask,
            shots: made.plan.shots.map((shot) => shot.kind), total: made.plan.total, picture: Boolean(made.canvas), video: made.video ? made.video.name : null
        } : { open, busy: false })
    };
}
