// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The HUD (www/titan/js/hud.js, TASKS T2).
 *
 * The rules of placing are pure, and held here on numbers: where a point in
 * the world is in the frame (checked against a real three.js camera), a
 * titan's bar held to the frame's edge when its head is out of it, a marker
 * for one off to a side, and nothing at all for a titan the fog is hiding.
 *
 * Then the live region, which must say what matters without becoming noise,
 * and the HUD's own half of the page, driven through a stand-in document.
 */
import { loadRealThree } from './helpers/real-three.mjs';
import { installDom } from './helpers/dom-stub.mjs';
import { installThree, uninstallAll } from './helpers/three-stub.mjs';

const { TITAN_CONFIG: SHIPPED } = await import('../www/titan/js/config.js');
// The game ships with its fog off (Steve, 2026-11-24). Most of what a HUD
// may show and when was decided by the fog, and the fog is kept, so this
// suite turns it on. What the HUD does with it off is held at the foot.
const CONFIG = { ...SHIPPED, fog: { ...SHIPPED.fog, on: true } };
const {
    clockText, kindName, weaponName, levelName, callText, refusalText, strikeText, sideOf, percentOf,
    projectToFrame, aimOfFrame, toPixels, placeBar, edgeMarker, placeIcon, iconText, shownTitans, fromStage, healthQuarter,
    createAnnouncer, sentencesFor, resultLine, resultDetail, accuracyOf, createHud, shownText, moreText, FOR_THE_RUN
} = await import('../www/titan/js/hud.js');
const { REFUSALS, createRadio, spend, heldAt, nextReturn, sharesAt } = await import('../www/titan/js/radio.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { fovFor, aimCamera } = await import('../www/titan/js/stage.js');
const { aimRay } = await import('../www/titan/js/field.js');

const DEG = Math.PI / 180;
const EYE = [0, CONFIG.seat.eyeHeight, 0];
const HUD = { ...CONFIG.hud, barHalf: 46 };
const WIDE = { width: 1280, height: 720 };
const TALL = { width: 390, height: 844 };
const viewOf = (frame, yaw = 0, pitch = 0) => {
    const aspect = frame.width / frame.height;
    return { eye: EYE, yaw, pitch, fov: fovFor(aspect, CONFIG.lens), aspect };
};

describe('words', () => {
    test('a clock is minutes and seconds, and never negative or not a number', () => {
        expect(clockText(0)).toBe('0:00');
        expect(clockText(59.9)).toBe('0:59');
        expect(clockText(60)).toBe('1:00');
        expect(clockText(412.5)).toBe('6:52');
        expect(clockText(-3)).toBe('0:00');
        expect(clockText(undefined)).toBe('0:00');
    });

    test('every kind, weapon and difficulty has a name, and a stranger has a plain one', () => {
        for (const kind of Object.keys(CONFIG.titans.kinds)) expect(kindName(kind)).toMatch(/^[A-Z][a-z]+$/);
        for (const weapon of ['mg', ...Object.keys(CONFIG.weapons)]) expect(weaponName(weapon)).toMatch(/^[A-Z]/);
        expect(['easy', 'medium', 'hard', 'chaos'].map(levelName)).toEqual(['Easy', 'Medium', 'Hard', 'Chaos']);
        expect(kindName('kraken')).toBe('Titan');
        expect(weaponName('spoon')).toBe('Machine gun');
    });

    test('EVERY REFUSAL THE RADIO CAN GIVE HAS ITS SENTENCE, and every call its confirmation', () => {
        const said = new Set();
        for (const reason of REFUSALS) {
            const words = refusalText(reason);
            expect([reason, words.length > 15]).toEqual([reason, true]);
            said.add(words);
        }
        // Each its own: "the radio is busy" is not the answer to everything.
        expect(said.size).toBe(REFUSALS.length);
        for (const call of ['ammo', 'repair', 'air']) expect(callText(call)).toMatch(/\.$/);
        expect(callText('air')).toMatch(/Ten seconds/);
        expect(refusalText('something new')).toBe(refusalText('no-calls'));
    });

    test('the house style: no dashes for commas, no semicolons, a full stop on every sentence', () => {
        const all = [...REFUSALS.map(refusalText), ...['ammo', 'repair', 'air'].map(callText),
            resultLine({ result: 'won', felled: 9, total: 9 }), resultLine({ result: 'lost', felled: 3, total: 9 })];
        for (const words of all) {
            expect(words).not.toMatch(/[—;]/);
            expect(words).toMatch(/\.$/);
        }
    });

    test('a side is said in words, and a share as a percent that is never nothing while anything is left', () => {
        expect(sideOf(-0.5)).toBe('on the left');
        expect(sideOf(0.5)).toBe('on the right');
        expect(sideOf(0.1)).toBe('straight ahead');
        expect(percentOf(1)).toBe(100);
        expect(percentOf(0.004)).toBe(1);
        expect(percentOf(0)).toBe(0);
        expect(percentOf(7)).toBe(100);
        expect(percentOf(NaN)).toBe(0);
    });

    test('what happened, and how the shooting went', () => {
        expect(resultLine({ result: 'won', felled: 14, total: 14 })).toBe('The line held. All 14 titans are down.');
        // A loss says which titan it fell at: the one that was not felled.
        expect(resultLine({ result: 'lost', felled: 5, total: 9 })).toBe('The line fell at titan 6 of 9.');
        expect(resultLine({ result: 'lost', felled: 9, total: 9 })).toBe('The line fell at titan 9 of 9.');
        // Under the end card's title, which has said which way it went, the
        // same news without saying it again.
        expect(resultDetail({ result: 'won', felled: 14, total: 14 })).toBe('All 14 titans are down.');
        expect(resultDetail({ result: 'lost', felled: 5, total: 9 })).toBe('It fell at titan 6 of 9.');
        expect(resultDetail({ result: 'lost', felled: 9, total: 9 })).toBe('It fell at titan 9 of 9.');
        expect(accuracyOf({ fired: 200, hits: 150, weak: 60 })).toEqual({ accuracy: 75, weak: 40 });
        expect(accuracyOf({ fired: 0, hits: 0, weak: 0 })).toEqual({ accuracy: 0, weak: 0 });
    });
});

describe('WHERE A POINT IS IN THE FRAME', () => {
    let THREE;
    beforeAll(async () => { THREE = await loadRealThree(); });

    test('the HUD\'s arithmetic is the camera\'s, for any aim, on a wide frame and a tall one', () => {
        const points = [[0, 60, -380], [120, 5, -200], [-80, 190, -140], [30, 13, -60], [-300, 0, -650]];
        for (const frame of [WIDE, TALL]) {
            for (const [yaw, pitch] of [[0, 0], [0.6, 0.2], [-1.0, 0.9], [0.3, -0.1]]) {
                const view = viewOf(frame, yaw, pitch);
                const camera = new THREE.PerspectiveCamera(view.fov, view.aspect, CONFIG.lens.near, CONFIG.lens.far);
                camera.position.set(...EYE);
                camera.rotation.order = 'YXZ';
                aimCamera(camera, yaw, pitch);
                camera.updateMatrixWorld(true);
                for (const point of points) {
                    const mine = projectToFrame(point, view);
                    const real = new THREE.Vector3(...point).project(camera);
                    // In front of the camera the two agree to a hair.
                    if (mine.ahead) {
                        expect(mine.x).toBeCloseTo(real.x, 6);
                        expect(mine.y).toBeCloseTo(real.y, 6);
                    }
                }
            }
        }
    });

    test('straight down the sight is the middle, right is right, up is up, and behind is behind', () => {
        const view = viewOf(WIDE, 0.4, 0.3);
        const d = aimRay(0.4, 0.3);
        const ahead = projectToFrame([EYE[0] + d[0] * 200, EYE[1] + d[1] * 200, EYE[2] + d[2] * 200], view);
        expect(ahead.x).toBeCloseTo(0, 12);
        expect(ahead.y).toBeCloseTo(0, 12);
        expect(ahead.ahead).toBe(true);
        const level = viewOf(WIDE);
        expect(projectToFrame([50, 13, -200], level).x).toBeGreaterThan(0);
        expect(projectToFrame([0, 60, -200], level).y).toBeGreaterThan(0);
        expect(projectToFrame([0, 13, 50], level).ahead).toBe(false);
        // The frame's top edge is at the half field of view.
        const top = Math.tan(level.fov * DEG / 2) * 200;
        expect(projectToFrame([0, 13 + top, -200], level).y).toBeCloseTo(1, 9);
    });

    test('A TAP ON THE GLASS IS A DIRECTION: the aim of a place in the frame is the reverse of projecting to it', () => {
        for (const frame of [WIDE, TALL]) {
            for (const [yaw, pitch] of [[0, 0], [0.5, 0.25], [-0.9, 0.6]]) {
                const view = viewOf(frame, yaw, pitch);
                for (const [nx, ny] of [[0, 0], [0.7, -0.4], [-0.9, 0.9], [0.2, 0.6]]) {
                    const at = aimOfFrame(nx, ny, view);
                    const d = aimRay(at.yaw, at.pitch);
                    const back = projectToFrame([EYE[0] + d[0] * 100, EYE[1] + d[1] * 100, EYE[2] + d[2] * 100], view);
                    expect(back.x).toBeCloseTo(nx, 9);
                    expect(back.y).toBeCloseTo(ny, 9);
                }
                // The middle of the frame is where the gun points.
                const middle = aimOfFrame(0, 0, view);
                expect(middle.yaw).toBeCloseTo(yaw, 12);
                expect(middle.pitch).toBeCloseTo(pitch, 12);
            }
        }
    });

    test('pixels run from the top left corner, down', () => {
        expect(toPixels({ x: -1, y: 1 }, WIDE)).toEqual({ x: 0, y: 0 });
        expect(toPixels({ x: 1, y: -1 }, WIDE)).toEqual({ x: 1280, y: 720 });
        expect(toPixels({ x: 0, y: 0 }, TALL)).toEqual({ x: 195, y: 422 });
    });
});

describe('A TITAN\'S BAR IS HELD TO THE FRAME\'S EDGE (PRD 8.6.2)', () => {
    test('above the head, while the head is in the frame', () => {
        const head = { x: 0.2, y: 0.3, ahead: true };
        const at = placeBar(head, WIDE, HUD);
        const pixel = toPixels(head, WIDE);
        expect(at).toEqual({ x: pixel.x, y: pixel.y - HUD.headroom, held: false });
    });

    test('a head out of the top of the frame: the bar is held at the top of the clear band, under it', () => {
        // A walker at the line, the gun level: its head is far above the frame.
        const head = projectToFrame([0, 100, -90], viewOf(WIDE));
        expect(head.y).toBeGreaterThan(1);
        const at = placeBar(head, WIDE, HUD);
        expect(at.held).toBe(true);
        expect(at.y).toBe(HUD.top);
        expect(at.x).toBeCloseTo(WIDE.width / 2, 6);
    });

    test('never over the chips at the top or the gauges at the bottom, and never off either side', () => {
        for (const frame of [WIDE, TALL]) {
            for (let x = -1.6; x <= 1.6; x += 0.2) {
                for (let y = -1.6; y <= 1.6; y += 0.2) {
                    const at = placeBar({ x, y, ahead: true }, frame, HUD);
                    expect(at.y).toBeGreaterThanOrEqual(HUD.top);
                    expect(at.y).toBeLessThanOrEqual(frame.height - HUD.bottom);
                    expect(at.x).toBeGreaterThanOrEqual(HUD.edge + HUD.barHalf);
                    expect(at.x).toBeLessThanOrEqual(frame.width - HUD.edge - HUD.barHalf);
                    // Held exactly when it is not where the head would put it.
                    const want = toPixels({ x, y }, frame);
                    expect(at.held).toBe(at.x !== want.x || at.y !== want.y - HUD.headroom);
                }
            }
        }
    });

    test('nothing for a head behind the camera, or for no head at all', () => {
        expect(placeBar({ x: 0, y: 0, ahead: false }, WIDE, HUD)).toBeNull();
        expect(placeBar(null, WIDE, HUD)).toBeNull();
    });

    test('a titan off to one side gets a marker at that edge, at its own height, and one in the frame gets none', () => {
        expect(edgeMarker({ x: 0.9, y: 0.2, ahead: true }, WIDE, HUD)).toBeNull();
        expect(edgeMarker({ x: 0.2, y: 3, ahead: true }, WIDE, HUD)).toBeNull();
        const left = edgeMarker({ x: -1.4, y: 0, ahead: true }, WIDE, HUD);
        expect(left).toEqual({ side: 'left', y: WIDE.height / 2 });
        const right = edgeMarker({ x: 2.2, y: 5, ahead: true }, WIDE, HUD);
        expect(right).toEqual({ side: 'right', y: HUD.top });
        expect(edgeMarker({ x: 1.01, y: -9, ahead: true }, TALL, HUD).y).toBe(TALL.height - HUD.bottom);
        expect(edgeMarker(null, WIDE, HUD)).toBeNull();
        // THE GUN TURNED HARD RIGHT, AND A TITAN IN THE FAR LEFT LANE: it is
        // more than ninety degrees round, behind the plane of the lens. It
        // still has a side, and the marker is on that side. (The first cut
        // said such a titan "cannot happen" and pointed right.)
        for (const frame of [WIDE, TALL]) {
            const left = projectToFrame([-80, 60, -60], viewOf(frame, 60 * DEG, 0.2));
            expect(left.ahead).toBe(false);
            expect(edgeMarker(left, frame, HUD)).toEqual({ side: 'left', y: frame.height / 2 });
            const right = projectToFrame([80, 60, -60], viewOf(frame, -60 * DEG, 0.2));
            expect(edgeMarker(right, frame, HUD).side).toBe('right');
        }
    });
});

describe('A BAR WITH THE SILHOUETTE, A MARKER ONLY ONCE IT HAS EMERGED (PRD 8.6 and 15.1.4)', () => {
    const IN = { x: 0.2, y: 0.3, ahead: true };
    const ASIDE = { x: 2, y: 0, ahead: true };
    const titan = (id, stage, living = true, head = ASIDE) => ({ id, kind: 'walker', stage, living, share: 0.5, head });

    test('the config names the two stages, and the bar\'s comes first', () => {
        expect(CONFIG.hud.barFrom).toBe('silhouette');
        expect(CONFIG.hud.markerFrom).toBe('emerged');
        // A bar at 600 meters, where the body's first trace shows, and a
        // marker at 380.
        expect(CONFIG.stages[CONFIG.hud.barFrom]).toBeGreaterThan(CONFIG.stages[CONFIG.hud.markerFrom] + 150);
    });

    test('the living that have reached a stage, or passed it', () => {
        const all = [titan(1, 'hidden'), titan(2, 'lights'), titan(3, 'silhouette'), titan(4, 'emerged'), titan(5, 'emerged', false), titan(6, 'silhouette', false)];
        expect(fromStage(all, 'hidden').map((t) => t.id)).toEqual([1, 2, 3, 4]);
        expect(fromStage(all, 'lights').map((t) => t.id)).toEqual([2, 3, 4]);
        expect(fromStage(all, 'silhouette').map((t) => t.id)).toEqual([3, 4]);
        expect(fromStage(all, 'emerged').map((t) => t.id)).toEqual([4]);
        // A stage nobody defined is nobody, not everybody.
        expect(fromStage(all, 'arrived')).toEqual([]);
        expect(fromStage(all, undefined)).toEqual([]);
        // What a marker may point at is unchanged: the emerged.
        expect(shownTitans(all).map((t) => t.id)).toEqual([4]);
    });

    describe('on the page', () => {
        let dom;
        let hud;
        const snap = (titans, focus = null) => ({
            time: 30, left: 14, health: 100, maxHealth: 100, weapon: 'mg', belt: 200, beltMax: 250, shots: 0,
            reloading: 0, held: 2, nextCall: 0, strikeIn: null, focus, titans
        });
        const up = (nodes) => nodes.map((node) => !node.classList.contains('hidden'));
        const bars = () => up(dom.el('titan-bars').children);
        const markers = () => up(dom.el('edge-markers').children);
        const none = () => new Array(hud.pool).fill(false);
        beforeEach(() => {
            installThree();
            dom = installDom();
            hud = createHud({ doc: dom.documentStub, config: CONFIG });
            hud.reset({ difficulty: 'hard', calls: 2 });
        });
        afterEach(() => {
            dom.uninstall();
            uninstallAll();
        });

        test('ONLY THE TITAN UNDER THE RETICLE HAS A BAR: a silhouette in the frame has none until it is aimed at, and then its bar and the larger one', () => {
            hud.update(snap([titan(3, 'silhouette', true, IN)]), WIDE, 0);
            expect(bars()).toEqual(none());
            expect(markers()).toEqual(none());
            expect(dom.el('focus-bar').classList.contains('hidden')).toBe(true);
            // The reticle comes onto it.
            hud.update(snap([titan(3, 'silhouette', true, IN)], 3), WIDE, 0.1);
            expect(bars()[0]).toBe(true);
            const bar = dom.el('titan-bars').children[0];
            expect(bar.children[1].textContent).toBe('50%');
            expect(dom.el('focus-bar').classList.contains('hidden')).toBe(false);
            expect(dom.el('focus-number').textContent).toBe('50%');
        });

        test('of several in the frame, the one aimed at has the bar and the others have none', () => {
            const three = [titan(3, 'emerged', true, IN), titan(4, 'silhouette', true, { x: 0.4, y: 0.2, ahead: true }), titan(5, 'emerged', true, { x: -0.4, y: 0.2, ahead: true })];
            hud.update(snap(three, 4), WIDE, 0);
            expect(bars().slice(0, 3)).toEqual([false, true, false]);
            // The reticle moves to another, and the bar moves with it at once.
            hud.update(snap(three, 5), WIDE, 0.1);
            expect(bars().slice(0, 3)).toEqual([false, false, true]);
        });

        test('IT STAYS A MOMENT AFTER THE RETICLE LEAVES, so a burst walked across a titan does not flicker it, and then it goes', () => {
            const one = [titan(3, 'emerged', true, IN)];
            hud.update(snap(one, 3), WIDE, 10);
            hud.update(snap(one), WIDE, 10 + CONFIG.hud.barLinger - 0.05);
            expect(bars()[0]).toBe(true);
            expect(dom.el('focus-bar').classList.contains('hidden')).toBe(false);
            hud.update(snap(one), WIDE, 10 + CONFIG.hud.barLinger + 0.05);
            expect(bars()).toEqual(none());
            expect(dom.el('focus-bar').classList.contains('hidden')).toBe(true);
            // Aimed at again while it lingers, the moment starts again.
            hud.update(snap(one, 3), WIDE, 20);
            hud.update(snap(one, 3), WIDE, 21);
            hud.update(snap(one), WIDE, 21 + CONFIG.hud.barLinger - 0.05);
            expect(bars()[0]).toBe(true);
            expect(CONFIG.hud.barLinger).toBeGreaterThan(0.5);
            expect(CONFIG.hud.barLinger).toBeLessThan(3);
        });

        test('a new run starts with no bar up, whoever was being aimed at when the last one ended', () => {
            const one = [titan(3, 'emerged', true, IN)];
            hud.update(snap(one, 3), WIDE, 5);
            hud.reset({ difficulty: 'easy', calls: 3 });
            hud.update(snap(one), WIDE, 5.1);
            expect(bars()).toEqual(none());
            expect(dom.el('focus-bar').classList.contains('hidden')).toBe(true);
        });

        test('one that is only lights in the fog, or not yet that, has nothing, wherever it is', () => {
            hud.update(snap([titan(1, 'hidden', true, IN), titan(2, 'lights', true, IN), titan(7, 'lights')], 2), WIDE, 0);
            expect(bars()).toEqual(none());
            expect(markers()).toEqual(none());
            expect(dom.el('focus-bar').classList.contains('hidden')).toBe(true);
        });

        test('NO MARKER FOR A TITAN THE FOG IS HIDING: a silhouette off to the side raises no marker, AND NO BAR HELD AT THE EDGE IN ITS PLACE', () => {
            // A bar held at the side of the frame for a titan out of it
            // would be a marker by another name.
            for (const head of [ASIDE, { x: -3, y: 0.2, ahead: true }, { x: 2, y: 0, ahead: false }, { x: -2, y: 0, ahead: false }]) {
                hud.update(snap([titan(3, 'silhouette', true, head)], 3), WIDE, 0);
                expect(bars()).toEqual(none());
                expect(markers()).toEqual(none());
            }
            // The moment it emerges, it has its marker, and still no bar.
            hud.update(snap([titan(3, 'emerged')], 3), WIDE, 0.1);
            expect(markers()[0]).toBe(true);
            expect(bars()).toEqual(none());
        });

        test('a silhouette whose head is out of the TOP of the frame keeps its bar, held under the top edge', () => {
            hud.update(snap([titan(3, 'silhouette', true, { x: 0.1, y: 1.8, ahead: true })], 3), WIDE, 0);
            expect(bars()[0]).toBe(true);
            expect(dom.el('titan-bars').children[0].classList.contains('held')).toBe(true);
        });

        test('a silhouette in the frame and an emerged titan off to the side: a bar for the one, a marker for the other', () => {
            hud.update(snap([titan(3, 'silhouette', true, IN), titan(4, 'emerged')], 3), WIDE, 0);
            expect(bars().slice(0, 2)).toEqual([true, false]);
            expect(markers().slice(0, 2)).toEqual([false, true]);
        });

        test('a falling titan has neither', () => {
            hud.update(snap([titan(3, 'silhouette', false, IN), titan(4, 'emerged', false)], 3), WIDE, 0);
            expect(bars()).toEqual(none());
            expect(markers()).toEqual(none());
        });
    });
});

describe('A REFUSED CALL IS SAID TOO, while it is still news (TASKS T3)', () => {
    const context = { titans: [], maxHealth: 100, healthBefore: 100, total: 5 };

    test('every reason is a sentence for the live region, and a call that goes through is said as before', () => {
        for (const reason of REFUSALS) {
            const said = sentencesFor([{ type: 'call', call: 'ammo', ok: false, reason }], context);
            expect(said).toEqual([{ text: refusalText(reason), passing: true }]);
        }
        expect(sentencesFor([{ type: 'call', call: 'air', ok: true }], context)).toEqual([{ text: callText('air'), topic: 'call-air' }]);
    });

    test('it is said at once when nothing else is being said', () => {
        const announcer = createAnnouncer(2.5);
        announcer.say(refusalText('belt-full'), { passing: true });
        expect(announcer.next(0)).toBe(refusalText('belt-full'));
    });

    test('IT GIVES WAY TO ANYTHING NEWER: a reason nobody heard is not read out after the thing that came next', () => {
        const announcer = createAnnouncer(2.5);
        announcer.say('Walker emerging on the left.');
        expect(announcer.next(0)).toBe('Walker emerging on the left.');
        // Three keys mashed while that is being read.
        announcer.say(refusalText('belt-full'), { passing: true });
        announcer.say(refusalText('whole'), { passing: true });
        announcer.say(refusalText('no-target'), { passing: true });
        expect(announcer.pending()).toBe(1);
        // And then something that matters.
        announcer.say(callText('ammo'), { topic: 'call-ammo' });
        expect(announcer.pending()).toBe(1);
        expect(announcer.next(2.5)).toBe(callText('ammo'));
        expect(announcer.next(5)).toBeNull();
    });

    test('left alone, the last reason given is the one that is said', () => {
        const announcer = createAnnouncer(2.5);
        announcer.say('Walker emerging on the left.');
        announcer.next(0);
        announcer.say(refusalText('belt-full'), { passing: true });
        announcer.say(refusalText('no-target'), { passing: true });
        expect(announcer.next(2.5)).toBe(refusalText('no-target'));
    });

    test('a strike that lands says whether it found anything, in the same words on the screen and aloud', () => {
        expect(strikeText(2)).toBe('The air strike landed on target.');
        expect(strikeText(1)).toBe('The air strike landed on target.');
        expect(strikeText(0)).toBe('The air strike landed wide.');
        expect(sentencesFor([{ type: 'strike-landed', x: 0, z: -300, hurt: [3] }], context)).toEqual([{ text: 'The air strike landed on target.' }]);
        expect(sentencesFor([{ type: 'strike-landed', x: 0, z: -300, hurt: [] }], context)).toEqual([{ text: 'The air strike landed wide.' }]);
    });
});

describe('THE LIVE REGION SAYS ONE THING AT A TIME, A FEW SECONDS APART (PRD 18.5)', () => {
    test('the first sentence is said at once, and the next waits its turn', () => {
        const a = createAnnouncer(2.5);
        a.say('One.');
        a.say('Two.');
        expect(a.next(10)).toBe('One.');
        expect(a.next(10.1)).toBeNull();
        expect(a.next(12.4)).toBeNull();
        expect(a.next(12.5)).toBe('Two.');
        expect(a.next(30)).toBeNull();
    });

    test('A BURST OF EVENTS IS NOT A BURST OF SPEECH: over a minute of two sentences a second, it speaks at its own pace', () => {
        const a = createAnnouncer(CONFIG.hud.announceGap);
        const spoken = [];
        for (let t = 0; t < 60; t += 1 / 60) {
            if (Math.round(t * 60) % 30 === 0) a.say(`Sentence at ${t.toFixed(1)}.`);
            const words = a.next(t);
            if (words) spoken.push(t);
        }
        expect(spoken.length).toBeLessThanOrEqual(Math.ceil(60 / CONFIG.hud.announceGap) + 1);
        for (let i = 1; i < spoken.length; i++) expect(spoken[i] - spoken[i - 1]).toBeGreaterThanOrEqual(CONFIG.hud.announceGap - 1e-9);
        // And what is waiting is never more than a few: old news is dropped.
        expect(a.pending()).toBeLessThanOrEqual(3);
    });

    test('only the latest on a topic is kept: the health is said once, as it is now', () => {
        const a = createAnnouncer(2.5);
        a.say('A titan emerged.');
        a.say('Emplacement at 75 percent.', { topic: 'health' });
        a.say('Emplacement at 50 percent.', { topic: 'health' });
        a.say('Emplacement at 25 percent.', { topic: 'health' });
        expect(a.next(0)).toBe('A titan emerged.');
        expect(a.next(5)).toBe('Emplacement at 25 percent.');
        expect(a.next(10)).toBeNull();
    });

    test('the result is said at once, whatever was waiting and however lately it spoke', () => {
        const a = createAnnouncer(2.5);
        a.say('One.');
        expect(a.next(0)).toBe('One.');
        a.say('Two.');
        a.say('Three.');
        a.say('The line held.', { urgent: true });
        expect(a.next(0.1)).toBe('The line held.');
        expect(a.next(60)).toBeNull();
        a.say('');
        expect(a.pending()).toBe(0);
    });

    test('the emplacement\'s health is said at each quarter it falls through, and not at every blow', () => {
        expect([100, 76, 75, 51, 50, 26, 25, 1, 0].map((h) => healthQuarter(h, 100))).toEqual([4, 4, 3, 3, 2, 2, 1, 1, 0]);
        const blows = [88, 76, 64, 52, 40, 28, 16, 4].map((health, i) => ({ type: 'damaged', id: 1, amount: 12, health, n: i }));
        const said = sentencesFor(blows, { titans: [], maxHealth: 100, healthBefore: 100, total: 5 });
        expect(said.map((s) => s.text)).toEqual([
            'Emplacement at 64 percent.', 'Emplacement at 40 percent.', 'Emplacement at 16 percent.'
        ]);
        for (const one of said) expect(one.topic).toBe('health');
    });

    test('what a real run says: a titan emerging and from which side, a call, a weapon, the result', () => {
        const sim = createSim(CONFIG, 'medium');
        const said = [];
        let before = sim.state.health;
        while (sim.state.phase === 'running' && sim.state.step < 400 * 60) {
            sim.step(sim.state.step === 60 ? { callAir: true, yaw: 0, pitch: -0.05 } : {});
            const events = sim.drain();
            said.push(...sentencesFor(events, { titans: sim.state.titans, maxHealth: sim.state.maxHealth, healthBefore: before, total: sim.state.total }));
            before = sim.state.health;
        }
        const texts = said.map((s) => s.text);
        // The first walker comes down the middle, and the second down a lane to the right.
        expect(texts).toContain('Walker emerging straight ahead.');
        expect(texts).toContain('Walker emerging on the right.');
        expect(texts).toContain('Air support is inbound. Ten seconds.');
        expect(texts).toContain('The air strike landed wide.');
        expect(texts.some((t) => /^Rockets on the (left|right)\. Shoot the icon to take them\.$/.test(t))).toBe(true);
        expect(texts.filter((t) => /^Emplacement at \d+ percent\.$/.test(t))).toHaveLength(3);
        const last = said[said.length - 1];
        expect(last).toEqual({ text: `The line fell at titan 1 of ${CONFIG.waves.medium.length}.`, urgent: true });
        // Nothing in the fog is given away: a titan is spoken of only as it emerges.
        expect(texts.filter((t) => /emerging/.test(t)).length).toBeLessThanOrEqual(sim.state.released);
        for (const t of texts) expect(t).not.toMatch(/[—;]/);
    });
});

describe('the HUD on the page', () => {
    let dom;
    let hud;
    beforeEach(() => {
        installThree();
        dom = installDom();
        hud = createHud({ doc: dom.documentStub, config: CONFIG });
        hud.reset({ difficulty: 'medium', calls: 3 });
    });
    afterEach(() => {
        dom.uninstall();
        uninstallAll();
    });

    const text = (id) => dom.el(id).textContent;
    const hidden = (id) => dom.el(id).classList.contains('hidden');
    const snap = (over = {}) => ({
        time: 0, left: 9, health: 100, maxHealth: 100, weapon: 'mg', belt: 250, beltMax: 250, shots: 0,
        reloading: 0, held: 3, nextCall: 0, strikeIn: null, focus: null, titans: [], ...over
    });
    const emerged = (id, head, share = 1, kind = 'walker') => ({ id, kind, stage: 'emerged', living: true, share, head });

    test('a new run: its difficulty, a pip for each call it holds, and nothing left over', () => {
        expect(text('run-level')).toBe('Medium');
        expect(dom.el('radio-pips').children).toHaveLength(3);
        hud.reset({ difficulty: 'hard', calls: 2 });
        expect(text('run-level')).toBe('Hard');
        expect(dom.el('radio-pips').children).toHaveLength(2);
        for (const id of ['focus-bar', 'strike-count', 'hud-notice', 'prompt']) expect([id, hidden(id)]).toEqual([id, true]);
    });

    test('it goes up and comes down, and a screenshot mode can leave the call buttons off', () => {
        hud.show(true);
        expect(dom.el('game-hud').classList.contains('visible')).toBe(true);
        expect(dom.el('call-buttons').classList.contains('visible')).toBe(true);
        hud.show(true, false);
        expect(dom.el('call-buttons').classList.contains('visible')).toBe(false);
        hud.show(false);
        expect(dom.el('game-hud').classList.contains('visible')).toBe(false);
    });

    test('the emplacement, the belt and the radio, each with its number', () => {
        hud.update(snap({ time: 83, left: 6, health: 61.4, belt: 180, held: 2, nextCall: 11.2 }), WIDE, 0);
        expect(text('run-clock')).toBe('1:23');
        expect(text('titans-left')).toBe('6');
        expect(text('health-number')).toBe('62');
        expect(dom.el('health-fill').style.width).toBe('61%');
        expect(text('belt-count')).toBe('180');
        expect(text('belt-note')).toBe('rounds');
        expect(text('radio-count')).toBe('2 of 3');
        expect(text('radio-next')).toBe('Next in 12 s');
        const pips = dom.el('radio-pips').children;
        expect(pips.map((p) => p.classList.contains('spent'))).toEqual([false, false, true]);
        expect(dom.el('game-hud').classList.contains('low-health')).toBe(false);
    });

    test('the belt says when it is low, when it is empty, when it is reloading, and when another weapon is in hand', () => {
        hud.update(snap({ belt: 60 }), WIDE, 0);
        expect(text('belt-note')).toBe('Low');
        hud.update(snap({ belt: 0 }), WIDE, 0);
        expect(text('belt-note')).toBe('Empty. Firing reserve');
        hud.update(snap({ belt: 0, reloading: 1.2 }), WIDE, 0);
        expect([text('belt-count'), text('belt-note')]).toEqual(['...', 'Reloading']);
        hud.update(snap({ weapon: 'rockets', shots: 5, belt: 12 }), WIDE, 0);
        expect([text('weapon-name'), text('belt-count'), text('belt-note')]).toEqual(['Rockets', '5', 'shots']);
        // Chaos's rockets, which never run out: the sign for it, and the word.
        hud.update(snap({ weapon: 'rockets', shots: Infinity, belt: 250 }), WIDE, 0);
        expect([text('weapon-name'), text('belt-count'), text('belt-note')]).toEqual(['Rockets', '\u221e', 'Unlimited']);
        hud.update(snap({ held: 3 }), WIDE, 0);
        expect(text('radio-next')).toBe('');
    });

    test('a quarter of its health or less is flagged, by more than a color', () => {
        hud.update(snap({ health: 26 }), WIDE, 0);
        expect(dom.el('game-hud').classList.contains('low-health')).toBe(false);
        hud.update(snap({ health: 25 }), WIDE, 0);
        expect(dom.el('game-hud').classList.contains('low-health')).toBe(true);
        // A sliver left is not shown as nothing.
        hud.update(snap({ health: 0.3 }), WIDE, 0);
        expect(text('health-number')).toBe('1');
        expect(dom.el('health-fill').style.width).toBe('1%');
    });

    test('the titan aimed at has a bar with its number, placed where the rule says, and marked when it is held', () => {
        const inFrame = { x: 0.2, y: 0.3, ahead: true };
        const above = { x: -0.5, y: 2.4, ahead: true };
        const two = [emerged(1, inFrame, 0.42), emerged(2, above, 1)];
        hud.update(snap({ titans: two, focus: 1 }), WIDE, 0);
        const bars = dom.el('titan-bars').children;
        expect(bars.map((b) => b.classList.contains('hidden'))).toEqual([false, true, true, true, true, true]);
        const first = placeBar(inFrame, WIDE, HUD);
        expect(bars[0].style.transform).toBe(`translate(${Math.round(first.x)}px, ${Math.round(first.y)}px)`);
        expect(bars[0].classList.contains('held')).toBe(false);
        expect(bars[0].children[1].textContent).toBe('42%');
        expect(bars[0].children[0].children[0].style.width).toBe('42%');
        // The other one, whose head is out of the top of the frame.
        hud.update(snap({ titans: two, focus: 2 }), WIDE, 0.1);
        expect(bars.map((b) => b.classList.contains('hidden'))).toEqual([true, false, true, true, true, true]);
        expect(bars[1].classList.contains('held')).toBe(true);
        expect(bars[1].style.transform).toBe(`translate(${Math.round(placeBar(above, WIDE, HUD).x)}px, ${HUD.top}px)`);
        // The titan goes, and its bar with it.
        hud.update(snap({ titans: [emerged(1, inFrame, 0.42)], focus: null }), WIDE, 0.2);
        expect(bars.map((b) => b.classList.contains('hidden'))).toEqual([true, true, true, true, true, true]);
    });

    test('one off to the side has a marker at that edge with its name and number, instead of a bar', () => {
        hud.update(snap({ titans: [emerged(1, { x: 1.7, y: 0.1, ahead: true }, 0.8, 'brute'), emerged(2, { x: -1.2, y: 0, ahead: true }, 0.3)] }), TALL, 0);
        const bars = dom.el('titan-bars').children;
        const markers = dom.el('edge-markers').children;
        expect(bars[0].classList.contains('hidden')).toBe(true);
        expect(markers[0].classList.contains('hidden')).toBe(false);
        expect(markers[0].classList.contains('right')).toBe(true);
        expect(markers[0].children[1].textContent).toBe('Brute 80%');
        expect(markers[0].style.transform).toMatch(new RegExp(`^translate\\(${TALL.width - HUD.edge}px, `));
        expect(markers[1].classList.contains('right')).toBe(false);
        expect(markers[1].children[1].textContent).toBe('Walker 30%');
        expect(markers[1].style.transform).toMatch(new RegExp(`^translate\\(${HUD.edge}px, `));
    });

    test('the titan under the reticle has a larger bar, with its kind\'s name', () => {
        const titans = [emerged(1, { x: 0, y: 0, ahead: true }, 0.66, 'apex'), emerged(2, { x: 0.5, y: 0, ahead: true }, 1)];
        hud.update(snap({ titans, focus: 1 }), WIDE, 0);
        expect(hidden('focus-bar')).toBe(false);
        expect([text('focus-name'), text('focus-number')]).toEqual(['Apex', '66%']);
        expect(dom.el('focus-fill').style.width).toBe('66%');
        // It stays a moment after the reticle leaves, and then goes.
        hud.update(snap({ titans, focus: null }), WIDE, 0.1);
        expect(hidden('focus-bar')).toBe(false);
        hud.update(snap({ titans, focus: null }), WIDE, CONFIG.hud.barLinger + 0.1);
        expect(hidden('focus-bar')).toBe(true);
    });

    test('the strike\'s countdown is on the screen for as long as one is on its way', () => {
        hud.update(snap({ strikeIn: 9.4 }), WIDE, 0);
        expect(hidden('strike-count')).toBe(false);
        expect(text('strike-count')).toBe('Air strike in 10');
        hud.update(snap({ strikeIn: 0.2 }), WIDE, 0);
        expect(text('strike-count')).toBe('Air strike in 1');
        hud.update(snap({ strikeIn: null }), WIDE, 0);
        expect(hidden('strike-count')).toBe(true);
    });

    test('A HIT MARKS THE RETICLE, A WEAK POINT WITH A DIFFERENT MARK, and each is gone a moment later', () => {
        hud.mark('hit', 5);
        expect(dom.el('hit-mark').className).toBe('hit-mark hit');
        hud.update(snap(), WIDE, 5 + CONFIG.hud.hitMark - 0.01);
        expect(dom.el('hit-mark').className).toBe('hit-mark hit');
        hud.update(snap(), WIDE, 5 + CONFIG.hud.hitMark);
        expect(dom.el('hit-mark').className).toBe('hit-mark');
        hud.mark('weak', 6);
        expect(dom.el('hit-mark').className).toBe('hit-mark weak');
        // A stream of hits keeps it up: each renews it.
        hud.mark('hit', 6.1);
        hud.update(snap(), WIDE, 6.2);
        expect(dom.el('hit-mark').className).toBe('hit-mark hit');
    });

    test('a notice shows for a few seconds, a prompt until it is taken away', () => {
        hud.notice('Your belt is already full.', 1);
        expect(hidden('hud-notice')).toBe(false);
        expect(text('hud-notice')).toBe('Your belt is already full.');
        hud.update(snap(), WIDE, 1 + CONFIG.hud.notice - 0.01);
        expect(hidden('hud-notice')).toBe(false);
        hud.update(snap(), WIDE, 1 + CONFIG.hud.notice);
        expect(hidden('hud-notice')).toBe(true);
        hud.notice('', 9);
        expect(hidden('hud-notice')).toBe(true);
        hud.prompt('Hold FIRE.');
        expect([hidden('prompt'), text('prompt')]).toEqual([false, 'Hold FIRE.']);
        hud.update(snap(), WIDE, 99);
        expect(hidden('prompt')).toBe(false);
        hud.prompt(null);
        expect(hidden('prompt')).toBe(true);
    });

    describe('THE RADIO, DRAWN (TASKS T3)', () => {
        const pips = () => dom.el('radio-pips').children;
        const fills = () => pips().map((pip) => pip.children[0].style.height);
        const chip = (call) => dom.el(`call-${call}`);
        const off = (call) => chip(call).classList.contains('unavailable');

        test('THE PIPS MATCH THE POOL: one each, full while its call is held, and each spent one refilling on its own timer', () => {
            const radio = createRadio(CONFIG.difficulty.medium);
            const at = (time) => hud.update(snap({
                held: heldAt(radio, time), nextCall: nextReturn(radio, time), pips: sharesAt(radio, time)
            }), WIDE, time);
            at(0);
            expect(fills()).toEqual(['100%', '100%', '100%']);
            expect(pips().map((pip) => pip.classList.contains('spent'))).toEqual([false, false, false]);
            // Two calls, ten seconds apart, on a wait of forty-five.
            spend(radio, 0);
            spend(radio, 10);
            at(10);
            expect(pips().map((pip) => pip.classList.contains('spent'))).toEqual([false, true, true]);
            expect(fills()).toEqual(['100%', '22%', '0%']);
            expect(text('radio-count')).toBe('1 of 3');
            at(32.5);
            expect(fills()).toEqual(['100%', '72%', '50%']);
            // The first is back: it is full, and solid again. The second is nearly there.
            at(45);
            expect(pips().map((pip) => pip.classList.contains('spent'))).toEqual([false, false, true]);
            expect(fills()).toEqual(['100%', '100%', '77%']);
            expect(text('radio-count')).toBe('2 of 3');
            // A breath before it returns it is still spent, and not shown as full.
            at(54.99);
            expect(fills()[2]).toBe('99%');
            expect(pips()[2].classList.contains('spent')).toBe(true);
            at(55);
            expect(fills()).toEqual(['100%', '100%', '100%']);
            expect(pips().map((pip) => pip.classList.contains('spent'))).toEqual([false, false, false]);
        });

        test('a pip is the dot and the fill inside it, and a new run makes them again', () => {
            for (const pip of pips()) {
                expect(pip.className).toBe('radio-pip');
                expect(pip.children).toHaveLength(1);
                expect(pip.children[0].className).toBe('radio-pip-fill');
            }
            hud.update(snap({ held: 1, pips: [1, 0.4, 0.1] }), WIDE, 0);
            hud.reset({ difficulty: 'hard', calls: 2 });
            expect(pips()).toHaveLength(2);
            hud.update(snap({ held: 2, pips: [1, 1] }), WIDE, 0);
            expect(fills()).toEqual(['100%', '100%']);
        });

        test('without the shares, a held call is full and a spent one is empty', () => {
            hud.update(snap({ held: 1, nextCall: 9 }), WIDE, 0);
            expect(fills()).toEqual(['100%', '0%', '0%']);
        });

        test('a fill that has not moved a whole percent is not written again', () => {
            const fill = pips()[2].children[0];
            let writes = 0;
            let held = '';
            Object.defineProperty(fill.style, 'height', { get: () => held, set: (v) => { held = v; writes += 1; } });
            for (let i = 0; i < 20; i++) hud.update(snap({ held: 2, pips: [1, 1, 0.4 + i * 0.0001] }), WIDE, i / 60);
            expect(writes).toBe(1);
            hud.update(snap({ held: 2, pips: [1, 1, 0.42] }), WIDE, 1);
            expect(writes).toBe(2);
        });

        test('A CALL THAT WOULD DO NOTHING IS SHOWN AS ONE, each chip by its own reason, and said so to a screen reader', () => {
            hud.update(snap({ calls: { ammo: 'belt-full', repair: null, air: 'no-target' } }), WIDE, 0);
            expect(['ammo', 'repair', 'air'].map(off)).toEqual([true, false, true]);
            expect(['ammo', 'repair', 'air'].map((call) => chip(call).getAttribute('aria-disabled'))).toEqual(['true', 'false', 'true']);
            hud.update(snap({ calls: { ammo: null, repair: 'repairing', air: null } }), WIDE, 0);
            expect(['ammo', 'repair', 'air'].map(off)).toEqual([false, true, false]);
            expect(['ammo', 'repair', 'air'].map((call) => chip(call).getAttribute('aria-disabled'))).toEqual(['false', 'true', 'false']);
        });

        const gone = (call) => chip(call).classList.contains('hidden');

        test('EVERY REFUSAL THE RULES CAN GIVE SHOWS ITS CHIP AS UNAVAILABLE (or not at all, where it holds for the whole run), and none of them switches the button off', () => {
            for (const reason of REFUSALS) {
                for (const call of ['ammo', 'repair', 'air']) {
                    hud.update(snap({ calls: { ammo: null, repair: null, air: null, [call]: reason } }), WIDE, 0);
                    const forTheRun = FOR_THE_RUN.includes(reason);
                    expect([reason, call, off(call), gone(call)]).toEqual([reason, call, !forTheRun, forTheRun]);
                    expect(chip(call).getAttribute('aria-disabled')).toBe('true');
                    // It can still be pressed, and the press says why (aim.js
                    // hands it over, and the rules answer with the reason).
                    expect(chip(call).disabled).not.toBe(true);
                    expect(chip(call).getAttribute('disabled')).toBeNull();
                }
            }
        });

        test('ON CHAOS (Steve, 2026-11-27: no repairs there) THE TWO CALLS THAT CAN NEVER BE MADE ARE NOT SHOWN, the air strike\'s chip stands alone, and a new run shows all three again', () => {
            // What the rules answer on Chaos with the belt and the health
            // as they may be: the rockets never run out, there are no
            // repairs, and the air strike waits on the reticle.
            expect(FOR_THE_RUN).toEqual(['unlimited', 'no-repairs']);
            hud.update(snap({ calls: { ammo: 'unlimited', repair: 'no-repairs', air: null } }), WIDE, 0);
            expect(['ammo', 'repair', 'air'].map(gone)).toEqual([true, true, false]);
            expect(['ammo', 'repair', 'air'].map(off)).toEqual([false, false, false]);
            hud.update(snap({ calls: { ammo: 'unlimited', repair: 'no-repairs', air: 'no-target' } }), WIDE, 0);
            expect(['ammo', 'repair', 'air'].map(gone)).toEqual([true, true, false]);
            expect(off('air')).toBe(true);
            hud.reset({ difficulty: 'medium', calls: 3 });
            expect(['ammo', 'repair', 'air'].map(gone)).toEqual([false, false, false]);
            expect(['ammo', 'repair', 'air'].map((call) => chip(call).getAttribute('aria-disabled'))).toEqual(['false', 'false', 'false']);
        });

        test('with nothing said about the calls the chips are left as they are, and a new run opens them all', () => {
            hud.update(snap({ calls: { ammo: 'belt-full', repair: 'whole', air: 'no-target' } }), WIDE, 0);
            hud.update(snap({ calls: null }), WIDE, 0);
            hud.update(snap(), WIDE, 0);
            expect(['ammo', 'repair', 'air'].map(off)).toEqual([true, true, true]);
            hud.reset({ difficulty: 'easy', calls: 3 });
            expect(['ammo', 'repair', 'air'].map(off)).toEqual([false, false, false]);
            expect(chip('air').getAttribute('aria-disabled')).toBe('false');
        });

        test('A REPAIR UNDER WAY: a word beside the number, and a stretch of the bar that shows how far it will fill', () => {
            hud.update(snap({ health: 40, repair: 0 }), WIDE, 0);
            expect(text('health-note')).toBe('');
            expect(dom.el('health-promise').style.width).toBe('0%');
            expect(dom.el('game-hud').classList.contains('repairing')).toBe(false);
            // Thirty-five health on its way.
            hud.update(snap({ health: 40, repair: 35 }), WIDE, 0);
            expect(text('health-note')).toBe('Repairing');
            expect(dom.el('health-fill').style.width).toBe('40%');
            expect(dom.el('health-promise').style.width).toBe('75%');
            expect(dom.el('game-hud').classList.contains('repairing')).toBe(true);
            // Part way: the fill climbs toward the promise, which stays put.
            hud.update(snap({ health: 61, repair: 14 }), WIDE, 1);
            expect(dom.el('health-fill').style.width).toBe('61%');
            expect(dom.el('health-promise').style.width).toBe('75%');
            // Struck during it: the promise falls with the bar (PRD 10.3.2).
            hud.update(snap({ health: 51, repair: 14 }), WIDE, 2);
            expect(dom.el('health-promise').style.width).toBe('65%');
            // Never past whole.
            hud.update(snap({ health: 90, repair: 30 }), WIDE, 3);
            expect(dom.el('health-promise').style.width).toBe('100%');
            hud.update(snap({ health: 100, repair: 0 }), WIDE, 4);
            expect(text('health-note')).toBe('');
            expect(dom.el('health-promise').style.width).toBe('0%');
            expect(dom.el('game-hud').classList.contains('repairing')).toBe(false);
        });

        test('a new run is not left saying a repair is under way', () => {
            hud.update(snap({ health: 40, repair: 35 }), WIDE, 0);
            hud.reset({ difficulty: 'easy', calls: 3 });
            expect(dom.el('game-hud').classList.contains('repairing')).toBe(false);
        });
    });

    describe('A LIVE WEAPON ICON IS NAMED, AND POINTED AT WHEN IT IS OUT OF VIEW (TASKS T4)', () => {
        const IN = { x: 0.3, y: 0.4, ahead: true };
        const label = () => dom.el('icon-marks').children[0];
        const marker = () => dom.el('icon-marks').children[1];
        const up = (node) => !node.classList.contains('hidden');
        const one = (weapon, at, left = 8.4) => [{ id: 1, weapon, left, at }];

        test('in the frame: its name beside it, to its right, and no marker', () => {
            const where = placeIcon(IN, WIDE, HUD);
            const at = toPixels(IN, WIDE);
            expect(where).toEqual({ kind: 'label', x: at.x + CONFIG.hud.iconGap, y: at.y });
            hud.update(snap({ icons: one('rockets', IN) }), WIDE, 0);
            expect([up(label()), up(marker())]).toEqual([true, false]);
            expect(label().children[1].textContent).toBe('Rockets');
            expect(label().style.transform).toBe(`translate(${Math.round(where.x)}px, ${Math.round(where.y)}px)`);
        });

        test('its name is held inside the frame: off the top it stays under the chips, and near the right edge it does not run off it', () => {
            const high = placeIcon({ x: 0, y: 1.6, ahead: true }, WIDE, HUD);
            expect(high).toMatchObject({ kind: 'label', y: CONFIG.hud.top });
            const low = placeIcon({ x: 0, y: -1.6, ahead: true }, WIDE, HUD);
            expect(low.y).toBe(WIDE.height - CONFIG.hud.bottom);
            const right = placeIcon({ x: 0.98, y: 0, ahead: true }, TALL, HUD);
            expect(right.kind).toBe('label');
            expect(right.x).toBe(TALL.width - CONFIG.hud.edge - CONFIG.hud.iconWide);
        });

        test('off to a side, or behind: a marker at that edge with its name and the seconds it has left, and no label', () => {
            for (const [at, side] of [[{ x: 1.7, y: 0.2, ahead: true }, 'right'], [{ x: -1.2, y: 0, ahead: true }, 'left'], [{ x: 2, y: 0, ahead: false }, 'right'], [{ x: -2, y: 0, ahead: false }, 'left']]) {
                expect(placeIcon(at, WIDE, HUD)).toMatchObject({ kind: 'marker', side });
                hud.update(snap({ icons: one('rockets', at, 3.2) }), WIDE, 0);
                expect([up(label()), up(marker())]).toEqual([false, true]);
                expect(marker().classList.contains('right')).toBe(side === 'right');
                expect(marker().children[2].textContent).toBe('Rockets 4 s');
            }
        });

        test('UNLIKE A TITAN IN THE FOG, AN ICON IS ALWAYS POINTED AT: it is the visitor\'s to find, on a schedule they can learn', () => {
            // A titan that is only a silhouette, off to the side, has no marker. An icon there has one.
            const aside = { x: 2, y: 0, ahead: true };
            hud.update(snap({ titans: [{ id: 3, kind: 'walker', stage: 'silhouette', living: true, share: 1, head: aside }], icons: one('rockets', aside) }), WIDE, 0);
            expect(dom.el('edge-markers').children.every((node) => node.classList.contains('hidden'))).toBe(true);
            expect(up(marker())).toBe(true);
        });

        test('WHAT AN ICON SAYS: rockets are up, where, and more rockets in hand say how many (every icon is rockets since 2026-11-25)', () => {
            expect(shownText('rockets')).toBe('Rockets are up. Shoot the icon to take them.');
            expect(shownText('rockets', 'on the left')).toBe('Rockets on the left. Shoot the icon to take them.');
            expect(moreText(8, 13)).toBe('8 more rockets. 13 in hand.');
            expect(weaponName('rockets')).toBe('Rockets');
            for (const gone of ['flak', 'lance']) expect(weaponName(gone)).toBe('Machine gun');
        });

        test('the seconds are whole and never nothing while it is still there', () => {
            expect(iconText('rockets', 10)).toBe('Rockets 10 s');
            expect(iconText('rockets', 9.01)).toBe('Rockets 10 s');
            expect(iconText('rockets', 0.02)).toBe('Rockets 1 s');
            expect(iconText('rockets', 0)).toBe('Rockets 1 s');
        });

        test('AN ICON\'S GLYPH IS ITS WEAPON\'S SHAPE: its own class, on the label and on the marker, and nothing else differs', () => {
            const classes = new Set();
            for (const weapon of Object.keys(CONFIG.weapons)) {
                hud.update(snap({ icons: one(weapon, IN) }), WIDE, 0);
                expect(label().children[0].className).toBe(`icon-glyph ${weapon}`);
                classes.add(label().children[0].className);
                hud.update(snap({ icons: one(weapon, { x: 2, y: 0, ahead: true }) }), WIDE, 0);
                expect(marker().children[1].className).toBe(`icon-glyph ${weapon}`);
                // The same marker, the same arrow, whichever weapon: only the glyph and the words change.
                expect(marker().className).toBe('edge-marker icon-marker right');
                expect(marker().children[0].className).toBe('edge-arrow');
            }
            // One weapon since the flak cannon and the lance were retired.
            expect(classes.size).toBe(Object.keys(CONFIG.weapons).length);
            expect(classes.size).toBe(1);
        });

        test('no icon, no name and no marker, and a new run starts with neither', () => {
            hud.update(snap({ icons: one('rockets', IN) }), WIDE, 0);
            hud.update(snap({ icons: [] }), WIDE, 0.1);
            expect([up(label()), up(marker())]).toEqual([false, false]);
            // A new run, started while a marker is up, and one started while a name is.
            hud.update(snap({ icons: one('rockets', { x: 2, y: 0, ahead: true }) }), WIDE, 0.2);
            expect([up(label()), up(marker())]).toEqual([false, true]);
            hud.reset({ difficulty: 'easy', calls: 3 });
            expect([up(label()), up(marker())]).toEqual([false, false]);
            hud.update(snap({ icons: one('rockets', IN) }), WIDE, 0.25);
            expect([up(label()), up(marker())]).toEqual([true, false]);
            hud.reset({ difficulty: 'easy', calls: 3 });
            expect([up(label()), up(marker())]).toEqual([false, false]);
            // A caller that says nothing about icons shows none.
            hud.update(snap(), WIDE, 0.3);
            expect([up(label()), up(marker())]).toEqual([false, false]);
            expect(placeIcon(null, WIDE, HUD)).toBeNull();
        });
    });

    test('what is spoken goes to the live region, a sentence at a time', () => {
        hud.speak([{ text: 'Walker emerging on the left.' }, { text: 'Ammunition is on its way.', topic: 'call-ammo' }]);
        hud.tick(0);
        expect(text('announcer')).toBe('Walker emerging on the left.');
        hud.tick(1);
        expect(text('announcer')).toBe('Walker emerging on the left.');
        hud.tick(CONFIG.hud.announceGap);
        expect(text('announcer')).toBe('Ammunition is on its way.');
    });

    test('a number that has not changed is not written again', () => {
        let writes = 0;
        const clock = dom.el('run-clock');
        let held = '';
        Object.defineProperty(clock, 'textContent', { get: () => held, set: (v) => { held = v; writes += 1; } });
        for (let i = 0; i < 30; i++) hud.update(snap({ time: 12 + i / 60 }), WIDE, i / 60);
        expect(writes).toBe(1);
        hud.update(snap({ time: 13.01 }), WIDE, 1);
        expect(writes).toBe(2);
    });
});

describe('WITH THE FOG OFF, AS IT SHIPS, NOTHING IS HIDDEN, so the HUD waits for nothing', () => {
    const IN = { x: 0.2, y: 0.3, ahead: true };
    const ASIDE = { x: 2, y: 0, ahead: true };
    const titan = (id, stage, head) => ({ id, kind: 'walker', stage, living: true, share: 0.5, head });
    const snap = (titans, focus = null) => ({
        time: 30, left: 14, health: 100, maxHealth: 100, weapon: 'mg', belt: 200, beltMax: 250, shots: 0,
        reloading: 0, held: 2, nextCall: 0, strikeIn: null, focus, titans
    });
    let dom;
    const shownIn = (id) => dom.el(id).children.map((node) => !node.classList.contains('hidden'));
    const make = (options = {}) => {
        const hud = createHud({ doc: dom.documentStub, config: SHIPPED, ...options });
        hud.reset({ difficulty: 'hard', calls: 2 });
        return hud;
    };
    beforeEach(() => { installThree(); dom = installDom(); });
    afterEach(() => { dom.uninstall(); uninstallAll(); });

    test('EVERY TITAN OFF TO THE SIDE HAS ITS MARKER from the moment it sets out, whatever stage the rules have it at', () => {
        expect(SHIPPED.fog.on).toBe(false);
        const hud = make();
        hud.update(snap([titan(1, 'hidden', ASIDE), titan(2, 'lights', { x: -2, y: 0, ahead: true }), titan(3, 'silhouette', ASIDE), titan(4, 'emerged', ASIDE)]), WIDE, 0);
        expect(shownIn('edge-markers').slice(0, 4)).toEqual([true, true, true, true]);
    });

    test('and one aimed at has its bar, however far out it is', () => {
        const hud = make();
        hud.update(snap([titan(1, 'hidden', IN)], 1), WIDE, 0);
        expect(shownIn('titan-bars')[0]).toBe(true);
        expect(dom.el('focus-bar').classList.contains('hidden')).toBe(false);
        // Still only the one aimed at.
        hud.update(snap([titan(1, 'hidden', IN), titan(2, 'emerged', { x: -0.3, y: 0.2, ahead: true })], 1), WIDE, 0.1);
        expect(shownIn('titan-bars').slice(0, 2)).toEqual([true, false]);
    });

    test('a HUD told there is fog, as `?fog=on` tells it, waits as it used to: the config still names the two stages', () => {
        expect(SHIPPED.hud.barFrom).toBe('silhouette');
        expect(SHIPPED.hud.markerFrom).toBe('emerged');
        const hud = make({ foggy: true });
        hud.update(snap([titan(1, 'hidden', ASIDE), titan(3, 'silhouette', ASIDE), titan(4, 'emerged', ASIDE)], 1), WIDE, 0);
        // Of the two the fog has shown, only the one that has emerged is
        // pointed at, and the one still hidden has nothing at all.
        expect(shownIn('edge-markers')).toEqual([false, true, false, false, false, false]);
        expect(shownIn('titan-bars')).toEqual([false, false, false, false, false, false]);
    });
});
