// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * "See what the trail camera saw" (www/lanterns/js/walkshare.js,
 * 2026-12-24): the card, and the video made on it while it plays. What is in
 * one is held in tests/lanterns-reel, and the way to it in
 * tests/lanterns-init.
 *
 * WHAT IS HELD: it always ends with something to share, it lets go of
 * everything whichever way it ends (the stage, the sound, the files), and
 * nobody is shown movement they asked not to be.
 */
import { installDom } from './helpers/dom-stub.mjs';
import { installThree } from './helpers/three-stub.mjs';

installThree();
const { LANTERNS_CONFIG } = await import('../www/lanterns/js/config.js');
const K = await import('../www/lanterns/js/walk.js');
const { buildWoods } = await import('../www/lanterns/js/woods.js');
const { createTape } = await import('../www/lanterns/js/tape.js');
const { REEL } = await import('../www/lanterns/js/reel.js');
const { createWalkShare, SHARE_WORDS } = await import('../www/lanterns/js/walkshare.js');

const C = K.walkRules(LANTERNS_CONFIG);
const woods = buildWoods(C.woods, C.camp);

/** A walk with her behind them all the way, ten seconds of it, taped. */
function taped() {
    const walk = K.createWalk(woods, C, { seed: 2 });
    const tape = createTape();
    K.stand(walk, walk.figures.her, { x: walk.me.x + 2, z: walk.me.z + 1 }, 'coming');
    for (let t = 0; t <= 10.001; t += 0.05) {
        tape.roll(walk, t);
        if (Math.abs(t - 5) < 0.01) tape.note('breath', 'her', 2, t);
    }
    tape.hear([{ voice: 'breath' }], 8);
    return tape;
}
const TAPE = taped();
const caught = () => ({ kind: 'caught', who: 'her', leg: 2, time: 95, last: TAPE.cut(0, 12), best: TAPE.best(), end: 10, shut: null });
const close = () => ({ kind: 'close', who: 'her', leg: 1, time: 40, last: null, best: TAPE.best(), end: 0 });

const IDS = ['title', 'stage', 'status', 'video-btn', 'picture-btn', 'link-btn', 'avatar', 'done-btn'];

describe('the trail camera\'s card', () => {
    let dom;
    let log;
    let share;
    const pinged = [];

    afterEach(() => { if (dom) dom.uninstall(); dom = null; });

    function build({ record = true, files = false, still = false, own = false, breaks = false } = {}) {
        installThree();
        dom = installDom();
        const { documentStub: doc, windowStub: win } = dom;
        log = { stage: [], sound: [], paints: [], shared: [], links: [], revoked: [], recorders: [] };
        class Recorder {
            static isTypeSupported(type) { return /mp4/.test(type); }

            constructor(stream, options) {
                if (breaks) throw new Error('no encoder');
                Object.assign(this, { stream, options, mimeType: options.mimeType, state: 'inactive' });
                log.recorders.push(this);
            }

            start() { this.state = 'recording'; }

            stop() {
                if (this.state !== 'recording') throw new Error('not recording');
                this.state = 'inactive';
                this.ondataavailable({ data: new Blob(['video'], { type: 'video/mp4' }) });
                this.onstop();
            }
        }
        const Canvas = function () {};
        if (record) Canvas.prototype.captureStream = () => ({});
        Object.assign(win, { HTMLCanvasElement: Canvas, Blob, File });
        if (record) win.MediaRecorder = Recorder;
        let n = 0;
        win.URL = { createObjectURL: () => { n += 1; return `blob:${n}`; }, revokeObjectURL: (url) => log.revoked.push(url) };
        Object.assign(globalThis.navigator, {
            canShare: () => files, share: async (data) => { log.shared.push(data); }, clipboard: { writeText: async (text) => { log.links.push(text); } }
        });
        const real = doc.createElement;
        doc.createElement = (tag) => {
            const node = real(tag);
            if (tag === 'canvas') {
                node.painted = 0;
                const g = new Proxy({ measureText: (text) => ({ width: text.length * 5 }) }, {
                    get: (own_, key) => (key in own_ ? own_[key] : key === 'drawImage' ? () => { node.painted += 1; } : () => ({ addColorStop() {}, data: new Uint8ClampedArray(160 * 160 * 4) })),
                    set: (own_, key, value) => { own_[key] = value; return true; }
                });
                node.getContext = () => g;
                node.captureStream = (fps) => { node.stream = { fps, first: node.painted, tracks: [], addTrack(track) { this.tracks.push(track); } }; return node.stream; };
                node.toBlob = (done, type) => done(new Blob(['picture'], { type }));
            }
            if (tag === 'a') node.click = () => log.links.push(node.download);
            return node;
        };
        const el = Object.fromEntries(IDS.map((id) => [`walk-share-${id}`, doc.createElement('button')]));
        el['walk-share-picture-btn'].classList.add('hidden');
        el.canvas = doc.createElement('div');
        const body = { ready: async () => true, own: () => own, show: () => log.stage.push('body'), hide() {}, dispose() { log.stage.push('gone'); } };
        share = createWalkShare({
            doc, win, el, still, body, title: 'Five Lanterns', random: () => 0.5, ping: (...one) => pinged.push(one),
            stage: { frameAs: (size) => log.stage.push(size ? size.width : 'back') },
            paint: (ghost, shot = {}) => log.paints.push(ghost ? { at: ghost.at, cam: Boolean(shot.cam), face: shot.face, me: ghost.me, lead: (shot.lead || []).map((one) => one.at) } : null),
            sound: {
                start() { log.sound.push('start'); return ['track']; }, play: (strip, from, to) => { if (strip) log.sound.push([from, to]); },
                cut: () => log.sound.push('cut'), stop: () => log.sound.push('stop')
            }
        });
        return { el, text: (id) => el[`walk-share-${id}`].textContent, node: (id) => el[`walk-share-${id}`], hidden: (id) => el[`walk-share-${id}`].classList.contains('hidden') };
    }
    /** Played to its end, thirty times a second. */
    async function play(seconds = 60) {
        for (let t = 0; t < seconds && share.isBusy(); t += 1 / 30) share.frame(1 / 30);
        for (let i = 0; i < 6; i++) await null;
    }

    test('WHOEVER IS IN IT IS IN THE MIDDLE OF A STEP: a picture, and the first of each shot, come with the second before them', async () => {
        build();
        await share.open({ kind: 'home', who: 'her', leg: 5, time: 300, last: TAPE.cut(4, 12), best: TAPE.best(), end: 5, shut: 8 });
        await play();
        const drawn = log.paints.filter(Boolean);
        const led = drawn.filter(({ lead }) => lead.length);
        // The picture, what is behind their shoulder, and what they saw.
        expect(led).toHaveLength(3);
        for (const { at, lead } of led) {
            expect(lead[0]).toBeLessThan(at - 1);
            expect(lead.at(-1)).toBeCloseTo(at - 1 / 30, 6);
            for (let i = 1; i < lead.length; i++) expect(lead[i]).toBeGreaterThan(lead[i - 1]);
        }
    });

    test('HOME, IT ENDS ON THE DOOR, whichever way they were looking (an upright picture is narrow), and nothing after it', async () => {
        build();
        const shut = 8;
        // (To one side of it, and looking at the floor.)
        const strip = TAPE.cut(4, 12);
        const last = { ...strip, snaps: strip.snaps.map((one) => ({ ...one, me: { ...one.me, x: 0.4, yaw: 0.6, pitch: -0.3 } })) };
        await share.open({ kind: 'home', who: 'her', leg: 5, time: 300, last, best: TAPE.best(), end: 5, shut });
        expect(share.state().shots).toEqual(['cam', 'saw', 'slate']);
        log.paints.length = 0;
        await play();
        const saw = log.paints.filter((one) => one && !one.cam);
        expect(saw.length).toBeGreaterThan(60);
        const { front } = woods.cabin;
        for (const { me, at } of saw) {
            // (Straight at the middle of it from where they are.)
            const reach = (me.z - front) / Math.cos(me.yaw);
            expect(me.x + Math.sin(me.yaw) * reach).toBeCloseTo(0, 6);
            expect(me.pitch).toBe(0);
            expect(at).toBeLessThan(shut + K.WALK.end.quiet - 0.4);
        }
        expect(Math.max(...saw.map(({ at }) => at))).toBeGreaterThan(shut + 0.3);
    });

    test('IT PLAYS AS IT OPENS, AND WHAT PLAYED IS THE VIDEO: sound asked for from the press, a frame painted before it is captured, and everything put back', async () => {
        const { text, node, hidden } = build();
        const opening = share.open(caught());
        // (Before anything is waited for, or a phone will not let it sound.)
        expect(log.sound).toEqual(['start']);
        await opening;
        expect(share.isBusy()).toBe(true);
        expect(text('title')).toBe('What the trail camera saw');
        expect(text('status')).toBe(SHARE_WORDS.playing);
        const [canvas] = node('stage').children;
        expect([canvas.width, canvas.height, canvas.stream.fps]).toEqual([720, 1280, 30]);
        expect(canvas.stream.first).toBeGreaterThan(0);
        expect(canvas.stream.tracks).toEqual(['track']);
        expect(node('video-btn').disabled).toBe(true);
        // The picture is there to be had already.
        expect(hidden('picture-btn')).toBe(false);
        await play();
        expect(share.state()).toMatchObject({ busy: false, video: 'five-lanterns-caught.mp4', picture: true, line: 'She got me with 2 lanterns lit.' });
        expect(text('status')).toBe('Your video is ready.');
        expect([node('video-btn').disabled, node('video-btn').focused, node('video-btn').classList.contains('nm-primary')]).toEqual([false, true, true]);
        expect(node('stage').children[0].src).toBe('blob:1');
        // The visitor's screen is theirs again, and so is the sound.
        expect(log.stage[log.stage.length - 1]).toBe('back');
        expect(log.paints[log.paints.length - 1]).toBe(null);
        expect(log.sound[log.sound.length - 1]).toBe('stop');
    });

    test('EVERY SECOND OF IT IS HEARD ONCE, and it is seen through their eyes, from the tree, and in its face', async () => {
        build();
        await share.open(caught());
        log.paints.length = 0;
        await play();
        const spans = log.sound.filter(Array.isArray);
        for (let i = 1; i < spans.length; i++) expect(spans[i][0]).toBeCloseTo(spans[i - 1][1], 1);
        const all = log.paints.filter(Boolean);
        expect(all.some((one) => one.cam)).toBe(true);
        expect(all.some((one) => !one.cam && !Number.isFinite(one.face))).toBe(true);
        const faces = all.filter((one) => Number.isFinite(one.face)).map((one) => one.face);
        expect(faces[0]).toBeLessThan(0.05);
        expect(faces[faces.length - 1]).toBeGreaterThan(1);
        for (let i = 1; i < all.length; i++) expect(all[i].at).toBeGreaterThanOrEqual(all[i - 1].at - 1e-6);
    });

    test('SHARED WHERE A PHONE CAN SHARE A FILE, saved where it cannot, the video and the picture both, and the link besides', async () => {
        const phone = build({ files: true });
        await share.open(caught());
        await play();
        expect(phone.text('video-btn')).toBe('Share the video');
        phone.node('video-btn').click();
        phone.node('picture-btn').click();
        await play(0);
        expect(log.shared.map((data) => data.files[0].name)).toEqual(['five-lanterns-caught.mp4', 'five-lanterns-caught.jpg']);
        expect(log.shared[0].text).toMatch(/^She got me with 2 lanterns lit\. Can you light all five\? http/);
        dom.uninstall();
        const desk = build({ files: false });
        await share.open(caught());
        await play();
        expect([desk.text('video-btn'), desk.text('picture-btn')]).toEqual(['Save the video', 'Save the picture']);
        desk.node('video-btn').click();
        await play(0);
        expect(log.links).toContain('five-lanterns-caught.mp4');
        expect(desk.text('status')).toBe(SHARE_WORDS.saved);
    });

    test('THE USAGE LOG IS TOLD WHAT WAS DONE and how it went, once each, and never what was in it (2026-12-27)', async () => {
        const phone = build({ files: true });
        pinged.length = 0;
        const result = caught();
        await share.open(result);
        await play();
        expect(pinged).toEqual([['clip-start', { kind: 'caught' }]]);
        phone.node('video-btn').click();
        await play(0);
        globalThis.navigator.share = async () => { throw Object.assign(new Error('no'), { name: 'AbortError' }); };
        phone.node('picture-btn').click();
        await play(0);
        // Opened again it is the same one, and nothing is made.
        share.close();
        await share.open(result);
        expect(pinged.splice(0)).toEqual([['clip-start', { kind: 'caught' }], ['clip-share', { kind: 'caught', outcome: 'shared' }], ['image-share', { kind: 'caught', outcome: 'cancelled' }]]);
        globalThis.navigator.share = async () => {};
        phone.node('link-btn').click();
        await play(0);
        expect(pinged.splice(0)).toEqual([['share', { kind: 'native', outcome: 'caught' }]]);
        dom.uninstall();
        const desk = build({ files: false });
        await share.open(caught());
        await play();
        desk.node('video-btn').click();
        await play(0);
        expect(pinged).toEqual([['clip-start', { kind: 'caught' }], ['clip-share', { kind: 'caught', outcome: 'saved' }]]);
    });

    test('A BROWSER THAT CANNOT SAVE ONE still plays it, and has the picture as the thing to share', async () => {
        for (const options of [{ record: false }, { breaks: true }]) {
            const { text, node, hidden } = build(options);
            await share.open(caught());
            expect(text('status')).toBe('Playing it back.');
            expect(hidden('video-btn')).toBe(true);
            await play();
            expect(text('status')).toBe(SHARE_WORDS.noVideo);
            expect([hidden('picture-btn'), node('picture-btn').classList.contains('nm-primary')]).toEqual([false, true]);
            expect(node('stage').children[0].getAttribute('aria-label')).toMatch(/^A picture from a trail camera/);
            expect(share.state().video).toBe(null);
            dom.uninstall();
        }
    });

    test('A TAB NOBODY IS LOOKING AT stops it, says so, and offers to play it again', async () => {
        const { text, node } = build();
        await share.open(caught());
        await play(2);
        share.hide();
        for (let i = 0; i < 6; i++) await null;
        expect(share.isBusy()).toBe(false);
        expect(text('status')).toBe('The video stopped when you left this page.');
        expect([node('video-btn').disabled, text('video-btn')]).toEqual([false, 'Play it back again']);
        // (Pressed again it has to wait, and a button that cannot be pressed
        // does not keep whoever is on it: they go to Done, and back when it is.)
        const { documentStub: doc } = dom;
        node('video-btn').focus();
        node('video-btn').click();
        expect([node('video-btn').disabled, doc.activeElement === node('done-btn')]).toEqual([true, true]);
        for (let i = 0; i < 6; i++) await null;
        expect(share.isBusy()).toBe(true);
        await play();
        expect([node('video-btn').disabled, doc.activeElement === node('video-btn')]).toEqual([false, true]);
        expect(share.state().video).toBe('five-lanterns-caught.mp4');
    });

    test('PUT AWAY HALF MADE, it is let go of, and opened again once made it is the same one', async () => {
        const { node } = build();
        const result = caught();
        await share.open(result);
        await play(2);
        share.close();
        expect([share.isBusy(), share.state().busy, log.sound[log.sound.length - 1]]).toEqual([false, false, 'stop']);
        expect(node('stage').children).toHaveLength(0);
        expect(log.recorders[0].state).toBe('inactive');
        await share.open(result);
        await play();
        share.close();
        await share.open(result);
        expect(share.isBusy()).toBe(false);
        expect(log.recorders).toHaveLength(2);
        expect(node('stage').children[0].src).toBe('blob:1');
        // A new walk lets go of that too, and of its address.
        share.release();
        expect(log.revoked).toEqual(['blob:1']);
        expect(share.state()).toEqual({ open: true, busy: false });
    });

    test('and closed before the visitor\'s own figure had even come, nothing begins', async () => {
        build();
        const opening = share.open(caught());
        share.close();
        await opening;
        expect(share.isBusy()).toBe(false);
        expect(log.recorders).toHaveLength(0);
        expect(log.sound).toEqual(['start', 'stop']);
    });

    test('SOMEBODY WHO ASKS FOR LESS MOTION is not shown it being made, and it does not start by itself', async () => {
        const { node } = build({ still: true });
        await share.open(caught());
        const [picture, video] = node('stage').children;
        expect(picture.width).toBe(REEL.still.width);
        expect(video.classList.contains('is-unseen')).toBe(true);
        await play();
        const [player] = node('stage').children;
        expect([player.autoplay, player.controls]).toEqual([false, true]);
    });

    test('WHOEVER HAS NO AVATAR is told they could be the one in the picture, and whoever has one is not', async () => {
        for (const own of [false, true]) {
            const { hidden } = build({ own });
            await share.open(close());
            expect([own, hidden('avatar')]).toEqual([own, own]);
            expect(share.state()).toMatchObject({ kind: 'close', line: 'She got this close.', shots: ['saw', 'cam', 'slate'] });
            share.close();
            dom.uninstall();
        }
    });

    test('its words are the site\'s own manner', () => {
        const every = (value) => (typeof value === 'string' ? [value] : typeof value === 'object' ? Object.values(value).flatMap(every) : []);
        const all = [...every(SHARE_WORDS), SHARE_WORDS.seen({ picture: 'A.', ask: 'B?' }), SHARE_WORDS.clip({ line: 'A.', ask: 'B?' })];
        for (const said of all) expect(said).not.toMatch(/[—–;]/);
    });
});
