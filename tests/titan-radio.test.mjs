// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The radio (www/titan/js/radio.js, and its wiring in sim.js).
 *
 * The brief's own sentence is the first test: calls are limited to X per Y
 * seconds. The pool is held to exactly that against thousands of generated
 * patterns of calling, in both directions: it never lets through an X plus
 * first call inside any Y seconds, and it never refuses one it owed.
 *
 * Then each refusal and its reason, and the three calls themselves played
 * through the real rules: the belt back after its reload, the health handed
 * over across five seconds while damage still counts, and the strike
 * landing ten seconds of rule time after the call, to the step, on the spot
 * the reticle was on.
 */
import { anglesTo, aimAtBox, marksman } from './helpers/titan-bot.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    REFUSALS, createRadio, heldAt, nextReturn, sharesAt, spend, refusal, markerFor, strikeShare, stepRepair
} = await import('../www/titan/js/radio.js');
const { createSim } = await import('../www/titan/js/sim.js');
const { isLiving } = await import('../www/titan/js/titans.js');

const HZ = CONFIG.sim.hz;
const DT = 1 / HZ;
const AIR = CONFIG.radio.air;

function seeded(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

describe('THE POOL: X calls in any Y seconds, exactly', () => {
    test('all held at the start, each back a wait after it was spent', () => {
        const radio = createRadio({ calls: 3, callSeconds: 45 });
        expect(heldAt(radio, 0)).toBe(3);
        expect(nextReturn(radio, 0)).toBe(0);
        expect(spend(radio, 10)).toBe(true);
        expect(spend(radio, 20)).toBe(true);
        expect(heldAt(radio, 20)).toBe(1);
        expect(nextReturn(radio, 20)).toBe(35);
        expect(spend(radio, 30)).toBe(true);
        expect(heldAt(radio, 30)).toBe(0);
        // None held: a spend is refused and changes nothing.
        expect(spend(radio, 40)).toBe(false);
        expect(nextReturn(radio, 40)).toBe(15);
        expect(heldAt(radio, 54.99)).toBe(0);
        // The first comes back at 55, the moment its wait is over.
        expect(heldAt(radio, 55)).toBe(1);
        expect(heldAt(radio, 75)).toBe(3);
    });

    test('over three thousand generated patterns: never more than X in any Y seconds, and never one refused that was owed', () => {
        const random = seeded(31337);
        for (let pattern = 0; pattern < 3000; pattern++) {
            const calls = 1 + Math.floor(random() * 4);
            const wait = 5 + Math.floor(random() * 60);
            const radio = createRadio({ calls, callSeconds: wait });
            // How eager this caller is: some hammer the button, some dawdle.
            const eager = [0.05, 0.3, 1, 4][pattern % 4] * wait / calls;
            const made = [];
            let time = 0;
            for (let i = 0; i < 60; i++) {
                time += random() * eager;
                // What the brief says, worked out the slow way: how many
                // calls were made in the Y seconds up to now.
                const recent = made.filter((at) => at > time - wait).length;
                const ok = spend(radio, time);
                if (ok !== recent < calls) {
                    throw new Error(`pattern ${pattern}: ${calls} per ${wait}, at ${time}, ${recent} recent, spend said ${ok}`);
                }
                if (ok) made.push(time);
                // And the count it reports agrees with the same sum.
                const now = made.filter((at) => at > time - wait).length;
                if (heldAt(radio, time) !== calls - now) throw new Error(`pattern ${pattern}: held ${heldAt(radio, time)}, owed ${calls - now}`);
            }
            // The window, checked once more over the whole pattern.
            for (const at of made) {
                expect(made.filter((other) => other > at - wait && other <= at).length).toBeLessThanOrEqual(calls);
            }
        }
    });

    test('each difficulty holds what the table says', () => {
        for (const [name, level] of Object.entries(CONFIG.difficulty)) {
            const radio = createRadio(level);
            expect([name, radio.calls, radio.wait]).toEqual([name, level.calls, level.callSeconds]);
            expect(heldAt(radio, 0)).toBe(level.calls);
        }
    });
});

describe('EACH CALL REFILLS ON ITS OWN TIMER (PRD 10.1.2): how full each one is', () => {
    const level = { calls: 3, callSeconds: 40 };

    test('all full at the start, and a spent one climbs from nothing to full across its wait', () => {
        const radio = createRadio(level);
        expect(sharesAt(radio, 0)).toEqual([1, 1, 1]);
        spend(radio, 10);
        expect(sharesAt(radio, 10)).toEqual([1, 1, 0]);
        expect(sharesAt(radio, 20)[2]).toBeCloseTo(0.25, 12);
        expect(sharesAt(radio, 30)[2]).toBeCloseTo(0.5, 12);
        expect(sharesAt(radio, 49.999)[2]).toBeGreaterThan(0.99);
        // Back: a held call is exactly 1, and a spent one is short of it.
        expect(sharesAt(radio, 49.999)[2]).toBeLessThan(1);
        expect(sharesAt(radio, 50)).toEqual([1, 1, 1]);
    });

    test('the fullest first, so the pips fill from the left and the next one back is the next one along', () => {
        const radio = createRadio(level);
        spend(radio, 0);
        spend(radio, 10);
        spend(radio, 25);
        const at30 = sharesAt(radio, 30);
        expect(at30[0]).toBeCloseTo(0.75, 12);
        expect(at30[1]).toBeCloseTo(0.5, 12);
        expect(at30[2]).toBeCloseTo(0.125, 12);
        const at45 = sharesAt(radio, 45);
        expect(at45[0]).toBe(1);
        expect(at45[1]).toBeCloseTo(0.875, 12);
        expect(at45[2]).toBeCloseTo(0.5, 12);
    });

    test('as many full ones as calls held, at every moment of two thousand generated runs of calling', () => {
        const random = seeded(8431);
        for (let run = 0; run < 200; run++) {
            const radio = createRadio({ calls: 1 + Math.floor(random() * 4), callSeconds: 5 + random() * 50 });
            let time = 0;
            for (let i = 0; i < 10; i++) {
                time += random() * 30;
                if (random() < 0.7) spend(radio, time);
                const shares = sharesAt(radio, time);
                expect(shares).toHaveLength(radio.calls);
                expect(shares.filter((share) => share === 1)).toHaveLength(heldAt(radio, time));
                for (let k = 1; k < shares.length; k++) expect(shares[k]).toBeLessThanOrEqual(shares[k - 1]);
                for (const share of shares) expect(share >= 0 && share <= 1).toBe(true);
                // The fullest of the spent ones is the one the HUD counts down to.
                const spent = shares.filter((share) => share < 1);
                if (spent.length) expect((1 - spent[0]) * radio.wait).toBeCloseTo(nextReturn(radio, time), 6);
            }
        }
    });

    test('asking how full they are changes nothing', () => {
        const radio = createRadio(level);
        spend(radio, 3);
        const before = JSON.stringify(radio);
        sharesAt(radio, 20);
        expect(JSON.stringify(radio)).toBe(before);
    });
});

describe('A CALL THAT WOULD DO NOTHING CANNOT BE MADE, and says why (PRD 10.1.1)', () => {
    const now = (over = {}) => ({
        time: 0, belt: 100, beltMax: 250, reloading: false, health: 60, maxHealth: 100, marker: { x: 0, z: -300 }, ...over
    });

    test('every reason, each from the one thing that causes it', () => {
        const radio = createRadio({ calls: 3, callSeconds: 45 });
        expect(refusal(radio, 'ammo', now())).toBeNull();
        expect(refusal(radio, 'repair', now())).toBeNull();
        expect(refusal(radio, 'air', now())).toBeNull();
        expect(refusal(radio, 'ammo', now({ belt: 250 }))).toBe('belt-full');
        expect(refusal(radio, 'ammo', now({ reloading: true }))).toBe('reloading');
        expect(refusal(radio, 'repair', now({ health: 100 }))).toBe('whole');
        expect(refusal({ ...radio, repair: 12 }, 'repair', now())).toBe('repairing');
        expect(refusal({ ...radio, strike: { x: 0, z: -200, lands: 99 } }, 'air', now())).toBe('strike-inbound');
        expect(refusal(radio, 'air', now({ marker: null }))).toBe('no-target');
        expect(refusal(radio, 'tea', now())).toBe('no-calls');
        const spent = createRadio({ calls: 1, callSeconds: 45 });
        spend(spent, 0);
        for (const call of ['ammo', 'repair', 'air']) expect(refusal(spent, call, now({ time: 10 }))).toBe('no-calls');
        // And every reason given is one the HUD has a sentence for.
        for (const reason of ['belt-full', 'reloading', 'whole', 'repairing', 'strike-inbound', 'no-target', 'no-calls', 'unlimited', 'no-repairs']) {
            expect(REFUSALS).toContain(reason);
        }
        expect(REFUSALS).toHaveLength(9);
        // On Chaos the rockets never run out: the ammunition call has nothing to bring.
        expect(refusal(createRadio({ calls: 3, callSeconds: 40 }), 'ammo', now({ unlimited: true, belt: 0 }))).toBe('unlimited');
    });

    test('ON CHAOS THERE ARE NO REPAIRS (Steve, 2026-11-27): the call is refused however damaged the emplacement is, before the empty pool or a repair under way, and the other calls are as ever', () => {
        const chaos = createRadio(CONFIG.difficulty.chaos);
        expect(chaos.repairs).toBe(false);
        for (const health of [1, 30, 60, 99]) expect(refusal(chaos, 'repair', now({ health }))).toBe('no-repairs');
        expect(refusal(chaos, 'repair', now({ health: 100 }))).toBe('no-repairs');
        expect(refusal(chaos, 'air', now())).toBeNull();
        const spent = createRadio(CONFIG.difficulty.chaos);
        for (let i = 0; i < CONFIG.difficulty.chaos.calls; i++) spend(spent, 0);
        expect(refusal(spent, 'repair', now({ time: 1 }))).toBe('no-repairs');
        // Every other difficulty has its repairs, and says nothing of it in
        // its table: only Chaos opts out.
        for (const name of ['easy', 'medium', 'hard']) {
            expect(CONFIG.difficulty[name].repairs).toBeUndefined();
            expect(createRadio(CONFIG.difficulty[name]).repairs).toBe(true);
            expect(refusal(createRadio(CONFIG.difficulty[name]), 'repair', now())).toBeNull();
        }
    });

    test('the useless reason is given before the empty pool, since it is the more useful thing to be told', () => {
        const spent = createRadio({ calls: 1, callSeconds: 45 });
        spend(spent, 0);
        expect(refusal(spent, 'ammo', now({ time: 1, belt: 250 }))).toBe('belt-full');
        expect(refusal(spent, 'repair', now({ time: 1, health: 100 }))).toBe('whole');
        expect(refusal(spent, 'air', now({ time: 1, marker: null }))).toBe('no-target');
    });
});

describe('where a strike is marked', () => {
    test('on the plain under whatever the reticle is on, and nowhere when it is on the sky', () => {
        // On a titan's chest, sixty meters up: the marker is under it.
        const onTitan = markerFor({ kind: 'titan', point: [120, 60, -300] }, AIR);
        expect(onTitan.x).toBeCloseTo(120, 9);
        expect(onTitan.z).toBeCloseTo(-300, 9);
        const onGround = markerFor({ kind: 'ground', point: [-50, 0, -200] }, AIR);
        expect([onGround.x, onGround.z]).toEqual([-50, -200]);
        expect(markerFor({ kind: 'sky', point: [0, 400, -600] }, AIR)).toBeNull();
        expect(markerFor({ kind: 'icon', point: [10, 30, -60] }, AIR)).toBeNull();
        expect(markerFor(null, AIR)).toBeNull();
    });

    test('never nearer than the nearest it may be, or further than the farthest, on the same bearing', () => {
        const near = markerFor({ kind: 'ground', point: [30, 0, -40] }, AIR);
        expect(Math.hypot(near.x, near.z)).toBeCloseTo(AIR.nearest, 9);
        expect(near.x / near.z).toBeCloseTo(30 / -40, 9);
        const far = markerFor({ kind: 'ground', point: [0, 0, -1400] }, AIR);
        expect(far.z).toBeCloseTo(-AIR.farthest, 9);
        // The nearest is well clear of the emplacement, and of its soldiers.
        expect(AIR.nearest - AIR.reach).toBeGreaterThanOrEqual(0);
    });

    test('all of it within the full radius, none of it past the reach, a straight line between', () => {
        expect(strikeShare(0, AIR)).toBe(1);
        expect(strikeShare(AIR.full, AIR)).toBe(1);
        expect(strikeShare((AIR.full + AIR.reach) / 2, AIR)).toBeCloseTo(0.5, 12);
        expect(strikeShare(AIR.reach, AIR)).toBe(0);
        expect(strikeShare(AIR.reach + 50, AIR)).toBe(0);
    });
});

describe('the three calls, through the rules', () => {
    /** A fresh run stepped with one input for `steps` steps. Returns the events. */
    const stepFor = (sim, steps, input = {}) => {
        const all = [];
        for (let i = 0; i < steps; i++) {
            sim.step(input);
            all.push(...sim.drain());
        }
        return all;
    };
    const calls = (events) => events.filter((e) => e.type === 'call');
    const DOWN = anglesTo([0, 0, -300], CONFIG);

    test('at the start the belt is full and the emplacement whole, so two of the three are refused, and nothing is spent', () => {
        const sim = createSim(CONFIG, 'medium');
        const events = stepFor(sim, 1, { callAmmo: true, callRepair: true });
        expect(calls(events)).toEqual([
            { type: 'call', call: 'ammo', ok: false, reason: 'belt-full' },
            { type: 'call', call: 'repair', ok: false, reason: 'whole' }
        ]);
        expect(heldAt(sim.state.radio, sim.state.time)).toBe(3);
        expect(sim.state.radio.used).toEqual({ ammo: 0, repair: 0, air: 0 });
    });

    test('a call is made on the step its button goes down, not for as long as it is held', () => {
        const sim = createSim(CONFIG, 'medium');
        stepFor(sim, 30, { fire: true, yaw: 0, pitch: 0.5 });
        const events = stepFor(sim, 200, { callAmmo: true });
        // One call, though the button was down for two hundred steps and the
        // belt was short for all of them until the reload ended.
        expect(calls(events)).toHaveLength(1);
        expect(calls(events)[0]).toMatchObject({ call: 'ammo', ok: true, held: 2 });
        // Let go and press again, with the belt now full: asked, and refused.
        stepFor(sim, 1, {});
        expect(calls(stepFor(sim, 1, { callAmmo: true }))[0]).toMatchObject({ ok: false, reason: 'belt-full' });
    });

    test('AMMUNITION: the gun is silent for the reload and the belt is full when it ends, to the step', () => {
        const sim = createSim(CONFIG, 'medium');
        stepFor(sim, 61, { fire: true, yaw: 0, pitch: 0.5 });
        const short = sim.state.gun.belt;
        expect(short).toBeLessThan(CONFIG.gun.belt);
        const reload = Math.round(CONFIG.gun.reload * HZ);
        const first = stepFor(sim, 1, { fire: true, yaw: 0, pitch: 0.5, callAmmo: true });
        expect(first.find((e) => e.type === 'reload-start')).toMatchObject({ seconds: CONFIG.gun.reload });
        const called = sim.state.step;
        const during = stepFor(sim, reload - 2, { fire: true, yaw: 0, pitch: 0.5 });
        // Trigger held throughout: not a round, and the belt is as it was.
        expect(during.filter((e) => e.type === 'fired')).toHaveLength(0);
        expect(during.some((e) => e.type === 'reload-end')).toBe(false);
        expect(sim.state.gun.belt).toBeLessThanOrEqual(short);
        // A second request while it is reloading is refused, and costs nothing.
        const again = stepFor(sim, 1, { fire: true, yaw: 0, pitch: 0.5, callAmmo: true });
        expect(calls(again)[0]).toMatchObject({ ok: false, reason: 'reloading' });
        expect(again.filter((e) => e.type === 'fired')).toHaveLength(0);
        // The reload ends on the step that is its whole length after the
        // call, and the gun speaks again on that step.
        const after = stepFor(sim, 1, { fire: true, yaw: 0, pitch: 0.5 });
        expect(sim.state.step).toBe(called + reload);
        expect(after.find((e) => e.type === 'reload-end')).toMatchObject({ belt: CONFIG.gun.belt });
        expect(after.filter((e) => e.type === 'fired')).toHaveLength(1);
        expect(sim.state.gun.belt).toBe(CONFIG.gun.belt - 1);
        expect(sim.state.radio.used.ammo).toBe(1);
    });

    test('REPAIR: about a third of its health, handed over across five seconds, and no more than whole', () => {
        const sim = createSim(CONFIG, 'medium');
        sim.state.health = 40;
        const repair = CONFIG.radio.repair;
        const events = stepFor(sim, 1, { callRepair: true });
        expect(events.find((e) => e.type === 'repair-start')).toMatchObject({ amount: repair.amount, seconds: repair.seconds });
        const half = Math.round(repair.seconds * HZ / 2);
        stepFor(sim, half, {});
        expect(sim.state.health).toBeCloseTo(40 + repair.amount / 2, 6);
        // Another while one is under way is refused.
        expect(calls(stepFor(sim, 1, { callRepair: true }))[0]).toMatchObject({ ok: false, reason: 'repairing' });
        // One step short of five seconds it is not all there yet, and on
        // the step that makes five seconds it is.
        stepFor(sim, half - 2, {});
        expect(sim.state.health).toBeLessThan(40 + repair.amount - 0.05);
        stepFor(sim, 1, {});
        expect(sim.state.health).toBeCloseTo(40 + repair.amount, 6);
        expect(sim.state.radio.repair).toBe(0);
        // Nearly whole: it is given what it is short of, and the rest is not kept.
        sim.state.health = 90;
        stepFor(sim, 1, {});
        stepFor(sim, 1, { callRepair: true });
        stepFor(sim, Math.round(repair.seconds * HZ) + 2, {});
        expect(sim.state.health).toBe(100);
        expect(sim.state.radio.repair).toBe(0);
    });

    test('damage taken during a repair still counts (PRD 10.3.2)', () => {
        const radio = createRadio(CONFIG.difficulty.medium);
        radio.repair = CONFIG.radio.repair.amount;
        let given = 0;
        for (let i = 0; i < 10 * HZ; i++) given += stepRepair(radio, DT, CONFIG);
        // The repair hands over its amount whatever else happens to the
        // health in the meantime. It does not top up to a level.
        expect(given).toBeCloseTo(CONFIG.radio.repair.amount, 9);
        expect(stepRepair(radio, DT, CONFIG)).toBe(0);
    });

    test('AIR SUPPORT lands exactly ten seconds of rule time after the call, where the reticle was', () => {
        const sim = createSim(CONFIG, 'medium');
        stepFor(sim, 100, DOWN);
        const called = sim.state.step + 1;
        const events = stepFor(sim, 1, { ...DOWN, callAir: true });
        const marked = events.find((e) => e.type === 'strike-marked');
        expect(marked.seconds).toBe(AIR.delay);
        expect(marked.x).toBeCloseTo(0, 6);
        expect(marked.z).toBeCloseTo(-300, 6);
        expect(sim.state.radio.strike).toMatchObject({ lands: called + AIR.delay * HZ });
        // The gun turns away at once. The marker stays where it was put.
        const waiting = stepFor(sim, AIR.delay * HZ - 1, { yaw: 0.8, pitch: 0.3 });
        expect(waiting.some((e) => e.type === 'strike-landed')).toBe(false);
        expect(sim.state.step).toBe(called + AIR.delay * HZ - 1);
        const landing = stepFor(sim, 1, { yaw: 0.8, pitch: 0.3 });
        expect(landing.find((e) => e.type === 'strike-landed')).toMatchObject({ x: marked.x, z: marked.z });
        expect(sim.state.radio.strike).toBeNull();
    });

    test('one strike at a time, and none at the sky', () => {
        const sim = createSim(CONFIG, 'medium');
        stepFor(sim, 10, DOWN);
        expect(calls(stepFor(sim, 1, { yaw: 0, pitch: 0.6, callAir: true }))[0]).toMatchObject({ ok: false, reason: 'no-target' });
        stepFor(sim, 1, DOWN);
        expect(calls(stepFor(sim, 1, { ...DOWN, callAir: true }))[0].ok).toBe(true);
        stepFor(sim, 1, DOWN);
        expect(calls(stepFor(sim, 1, { ...DOWN, callAir: true }))[0]).toMatchObject({ ok: false, reason: 'strike-inbound' });
        expect(sim.state.radio.used.air).toBe(1);
    });

    test('the pool runs dry, says so, and comes back when the table says', () => {
        const sim = createSim(CONFIG, 'hard');
        const level = CONFIG.difficulty.hard;
        // Two repairs on Hard, a repair's length apart, and the pool is empty.
        sim.state.health = 10;
        stepFor(sim, 1, { callRepair: true });
        stepFor(sim, Math.round(CONFIG.radio.repair.seconds * HZ) + 5, {});
        const second = sim.state.step + 1;
        expect(calls(stepFor(sim, 1, { callRepair: true }))[0]).toMatchObject({ ok: true, held: 0 });
        stepFor(sim, Math.round(CONFIG.radio.repair.seconds * HZ) + 5, {});
        expect(calls(stepFor(sim, 1, { callRepair: true }))[0]).toMatchObject({ ok: false, reason: 'no-calls' });
        // The first comes back a wait after it was made, on step one.
        const back = 1 + level.callSeconds * HZ;
        stepFor(sim, back - sim.state.step - 2, {});
        expect(heldAt(sim.state.radio, sim.state.time)).toBe(0);
        stepFor(sim, 2, {});
        expect(heldAt(sim.state.radio, sim.state.time)).toBe(1);
        expect(second).toBeGreaterThan(1);
    });

    test('a strike badly hurts what is under it, once, by how near it was, and never the emplacement', () => {
        const sim = createSim(CONFIG, 'medium');
        // Let the first walker walk in to the line, untouched.
        marksman(sim, CONFIG, (s) => s.state.titans.some((t) => t.state !== 'walking' && t.state !== 'rising'), { fire: false, seconds: 200 });
        const titan = sim.state.titans.find(isLiving);
        expect(titan.kind).toBe('walker');
        const hp = titan.hp;
        const health = sim.state.health;
        // On its chest: the marker goes under it, held out to the nearest
        // a marker may be, which is still inside the full radius of where
        // the walker stands.
        const aim = aimAtBox(sim, titan, 'chest', CONFIG);
        const events = stepFor(sim, 1, { ...aim, callAir: true });
        const marked = events.find((e) => e.type === 'strike-marked');
        expect(Math.hypot(marked.x, marked.z)).toBeCloseTo(AIR.nearest, 6);
        const rest = stepFor(sim, AIR.delay * HZ, { yaw: 0.9, pitch: 0 });
        const landed = rest.find((e) => e.type === 'strike-landed');
        expect(landed.hurt).toEqual([titan.id]);
        expect(titan.hp).toBeCloseTo(hp - AIR.damage, 6);
        // About half a standard titan (PRD 10.4.5).
        expect(AIR.damage / CONFIG.titans.kinds.walker.health).toBeGreaterThan(0.35);
        expect(AIR.damage / CONFIG.titans.kinds.walker.health).toBeLessThan(0.6);
        // The emplacement lost only what the titan's own blows cost it.
        const blows = rest.filter((e) => e.type === 'damaged').reduce((sum, e) => sum + e.amount, 0);
        expect(sim.state.health).toBeCloseTo(health - blows, 9);
        // Nothing is left to land twice.
        expect(stepFor(sim, 120, {}).some((e) => e.type === 'strike-landed')).toBe(false);
    });

    test('a titan that has walked out from under the marker is not hurt (PRD 10.4.3)', () => {
        const sim = createSim(CONFIG, 'medium');
        marksman(sim, CONFIG, (s) => s.state.titans.some((t) => t.range < 520), { fire: false, seconds: 200 });
        const titan = sim.state.titans.find(isLiving);
        const hp = titan.hp;
        const range = titan.range;
        // THE BARRICADE HIDES THE GROUND BEHIND IT: from the seat, thirteen
        // meters up, the airliners at three hundred meters stand over every
        // patch of ground out to a kilometer, and since they can be set off
        // (hazards.js) a reticle there is on an airliner, and a strike
        // marked there lands on it. This is about the strike's reach, so
        // the barricade is taken out of the way first, as if trodden flat.
        for (const hazard of sim.state.hazards.list) if (hazard.kind === 'airliner') hazard.state = 'crushed';
        // Marked where it stands NOW, five hundred meters out.
        const events = stepFor(sim, 1, { ...anglesTo([0, 0, -range], CONFIG), callAir: true });
        expect(events.some((e) => e.type === 'strike-marked')).toBe(true);
        const rest = stepFor(sim, AIR.delay * HZ, {});
        // Ten seconds at eight meters a second is eighty meters: out of the
        // full radius, inside the reach. Hurt, but by less than all of it.
        expect(range - titan.range).toBeGreaterThan(AIR.full);
        expect(range - titan.range).toBeLessThan(AIR.reach);
        expect(rest.find((e) => e.type === 'strike-landed').hurt).toEqual([titan.id]);
        expect(hp - titan.hp).toBeGreaterThan(0);
        expect(hp - titan.hp).toBeLessThan(AIR.damage * 0.9);
    });
});

describe('WHAT A CALL\'S CHIP SHOWS IS WHAT PRESSING IT WOULD DO (TASKS T3)', () => {
    const DOWN = anglesTo([0, 0, -300], CONFIG);
    const KEY = { ammo: 'callAmmo', repair: 'callRepair', air: 'callAir' };

    test('at the start: the belt is full, nothing is damaged, and the gun is on the sky', () => {
        const sim = createSim(CONFIG, 'medium');
        sim.step({});
        expect(sim.refusals()).toEqual({ ammo: 'belt-full', repair: 'whole', air: 'no-target' });
        // With the reticle on the plain the strike can be called.
        sim.step({ yaw: DOWN.yaw, pitch: DOWN.pitch });
        expect(sim.refusals().air).toBeNull();
    });

    test('asking changes nothing: not the pool, not the belt, not a step of the run', () => {
        const sim = createSim(CONFIG, 'medium');
        for (let i = 0; i < 120; i++) sim.step({ fire: true, yaw: DOWN.yaw, pitch: DOWN.pitch });
        sim.drain();
        const before = JSON.stringify([sim.state.radio, sim.state.gun, sim.state.health, sim.state.step]);
        for (let i = 0; i < 20; i++) sim.refusals();
        expect(JSON.stringify([sim.state.radio, sim.state.gun, sim.state.health, sim.state.step])).toBe(before);
        expect(sim.drain()).toEqual([]);
    });

    test('through whole scripted runs, every call pressed is answered exactly as the chips say', () => {
        // A press is decided at the end of a step. A call that is REFUSED
        // changes nothing, so what the chips say after that step is what was
        // just decided, word for word. A call that goes through must have
        // been open, and its chip then shows what it set going.
        const BUSY = { ammo: 'reloading', repair: 'repairing', air: 'strike-inbound' };
        const random = seeded(77);
        for (const level of ['easy', 'medium', 'hard']) {
            const sim = createSim(CONFIG, level);
            const seen = new Set();
            let asked = 0;
            let agreed = 0;
            for (let step = 0; step < 150 * HZ && sim.state.phase === 'running'; step++) {
                const aim = step % 400 < 200 ? DOWN : { yaw: 0, pitch: 0.3 };
                const input = { yaw: aim.yaw, pitch: aim.pitch, fire: step % 900 < 500 };
                if (random() > 0.02) {
                    sim.step(input);
                    sim.drain();
                    continue;
                }
                const kind = ['ammo', 'repair', 'air'][Math.floor(random() * 3)];
                const before = sim.refusals()[kind];
                sim.step({ ...input, [KEY[kind]]: true });
                const call = sim.drain().find((e) => e.type === 'call');
                expect(call).toBeDefined();
                const after = sim.refusals()[kind];
                asked += 1;
                seen.add(call.ok ? 'ok' : call.reason);
                if (call.ok) expect([level, step, kind, after]).toEqual([level, step, kind, BUSY[kind]]);
                else expect([level, step, kind, after]).toEqual([level, step, kind, call.reason]);
                // What the chip showed the frame BEFORE is the same answer,
                // but for the rare step on which the thing it hangs on
                // changed (a reload ending, the belt just emptied).
                if (before === (call.ok ? null : call.reason)) agreed += 1;
                // Let go, so the next press is a press.
                sim.step(input);
                sim.drain();
                step += 1;
            }
            expect(asked).toBeGreaterThan(40);
            expect(agreed / asked).toBeGreaterThan(0.9);
            // Both answers were met, and more than one reason for a no.
            expect(seen.has('ok')).toBe(true);
            expect(seen.size).toBeGreaterThanOrEqual(4);
        }
    });

    test('each reason the chips can show, from the one thing that causes it', () => {
        const sim = createSim(CONFIG, 'medium');
        const hold = { yaw: DOWN.yaw, pitch: DOWN.pitch };
        // Fire some, and call for ammunition: a belt is on its way.
        for (let i = 0; i < 60; i++) sim.step({ ...hold, fire: true });
        expect(sim.refusals().ammo).toBeNull();
        sim.step({ ...hold, callAmmo: true });
        expect(sim.refusals().ammo).toBe('reloading');
        // A strike marked: another cannot be.
        sim.step({ ...hold, callAir: true });
        expect(sim.refusals().air).toBe('strike-inbound');
        // Damage, and a repair: another cannot be started.
        sim.state.health = 40;
        expect(sim.refusals().repair).toBeNull();
        sim.step({ ...hold, callRepair: true });
        expect(sim.refusals().repair).toBe('repairing');
        // Three calls made, so the pool is empty: when the belt is short
        // again, that is the reason.
        for (let i = 0; i < CONFIG.gun.reload * HZ + 5; i++) sim.step({ ...hold, fire: true });
        expect(sim.refusals().ammo).toBe('no-calls');
        // What the caller already knows the reticle is on is taken at its word.
        expect(sim.refusals({ kind: 'sky', t: 1, point: [0, 0, 0] }).air).toBe('strike-inbound');
    });

    test('the reticle the page already worked out is used as given, and decides the strike\'s chip', () => {
        const sim = createSim(CONFIG, 'medium');
        sim.step({ yaw: DOWN.yaw, pitch: DOWN.pitch });
        expect(sim.refusals(sim.sight()).air).toBeNull();
        expect(sim.refusals({ kind: 'sky', t: 760, point: [0, 500, -500] }).air).toBe('no-target');
        expect(sim.refusals({ kind: 'ground', t: 300, point: [0, 0, -300] }).air).toBeNull();
    });
});

