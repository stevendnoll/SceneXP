// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * farfightview.js - the other fight, drawn (farfight.js says what and when).
 *
 * THE TITAN is a titan's own view (titanview.js), posed each frame from the
 * bout's plan: its seams burn hotter and its plates break away as it is
 * worn down, and when it has fallen it crumbles, as the field's do. A new
 * bout is a new titan on the same view, whole again.
 *
 * ITS SOLDIERS are what can be seen of soldiers a kilometer away: their
 * tracers, ONE ribbon mesh of streaks turned to face the seat (as the
 * contrails are), climbing from each post that is firing to where it aims;
 * the sparks of their rounds on it; a gun's flash and the hit it makes; a
 * rocket with its smoke; and the dust where a blow of its comes down on
 * them. The flashes are a pool of light of their own (effects.js
 * createBursts), none under calmer effects, and the smoke and dust are
 * thrown into the page's one pool of motes.
 *
 * WHAT IS LIGHT FADES ITSELF, AND WHAT IS SOLID TAKES THE FOG, as
 * everywhere (tests/titan-fog). It is put away while the fog is on and when
 * the background is turned off.
 *
 * IT CLIMBS OUT OF BROKEN GROUND, as the field's titans do (TASKS T9a,
 * Steve's look at the opening: the ground it came out of "looks like plain
 * and flat"). The same heaved slabs round a scorched pit (breachview.js),
 * coming up with its climb and set on the hill's own slope, the same earth
 * and dust thrown at each moment of the climb (motes.js breachOf), and the
 * same light up out of the pit as it cracks and heaves, none under calmer
 * effects. Each arena keeps its pit until its next bout breaks it again.
 *
 * FOR THE SOUND (T8): each blow, each gun's shot and rocket's hit, its
 * heave out of the ground, and its fall are put in the outbox as they
 * happen, for main.js to take.
 */

import { createBouts, fellBout, titanAt, jointsAt, aimOf, firing, burstsBetween, tracersOf } from './farfight.min.js';
import { createTitanView } from './titanview.min.js';
import { createBursts } from './effects.min.js';
import { seeded } from './stone.min.js';
import { createBreachView } from './breachview.min.js';
import { breachOf, climbDustOf } from './motes.min.js';
import { cityGround } from './skyline.min.js';

const lerp = (a, b, t) => a + (b - a) * t;

/** Puffs of smoke or dust at a point, thrown up and out (motes.js). */
function puffsAt(point, seed, spec, puffs = spec.puffs) {
    const random = seeded(seed);
    const out = [];
    for (let i = 0; i < puffs; i++) {
        const speed = spec.speed ? lerp(spec.speed[0], spec.speed[1], random()) : 1;
        const angle = random() * Math.PI * 2;
        out.push({
            at: [point[0], point[1], point[2]],
            v: [Math.cos(angle) * speed * 0.6, speed, Math.sin(angle) * speed * 0.6],
            size: lerp(spec.size[0], spec.size[1], random()),
            life: lerp(spec.life[0], spec.life[1], random()),
            grow: spec.grow, gravity: 0, drag: spec.drag, wind: spec.wind, color: spec.color
        });
    }
    return out;
}

/**
 * The other fight in the scene. `sync({ clock, time, delta, strength,
 * calm })`: `clock` is the setting's (the fight keeps it, and a new run
 * does not start it again), `time` the motes' own, `strength` the
 * background's (none puts it away). `show(on)` puts it away while the fog
 * is on.
 */
export function createFarFightView(scene, config, { motes = null } = {}) {
    const F = config.farfight;
    const T = F.tracers;
    const eye = [0, config.seat.eyeHeight, 0];
    // The flashes' pool is told where the seat is as a point with names.
    const seat = { x: eye[0], y: eye[1], z: eye[2] };
    const bouts = createBouts(config);
    const group = new THREE.Group();
    group.name = 'far-fight';
    scene.add(group);

    const first = bouts.at(0);
    const titan = createTitanView(first.build, config);
    titan.group.visible = false;
    group.add(titan.group);

    // The tracers: a streak for each dash of each post, and one for each
    // rocket's head.
    const streaks = F.posts.count * (T.dashes + 1);
    const positions = new Float32Array(streaks * 4 * 3);
    const colors = new Float32Array(streaks * 4 * 4);
    const index = [];
    for (let q = 0; q < streaks; q++) index.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 1, q * 4 + 3, q * 4 + 2);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    geometry.setIndex(index);
    const light = new THREE.MeshBasicMaterial({
        color: T.color, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    light.userData.selfFog = true;
    const tracers = new THREE.Mesh(geometry, light);
    tracers.name = 'far-tracers';
    tracers.frustumCulled = false;
    group.add(tracers);

    const bursts = createBursts(group, config, { kinds: F.bursts, size: 40, name: 'far-flashes' });
    // The ground it breaks: a breach for each arena, in the fight's own
    // group, so it is put away with it.
    const breaches = createBreachView(group, { ...config, breach: { ...config.breach, most: F.arenas.length } });
    const groundAt = (x, z) => cityGround(x, z, config);
    // How much of a recipe is thrown: the pool's own share (less on a
    // phone), and less again under calmer effects.
    const shareOf = (calm) => (motes && Number.isFinite(motes.share) ? motes.share : 1) * (calm ? config.ambient.calm : 1);

    let heard = [];
    // A bout brought to an end by a won run (`fell`), shown in place of its
    // plan while `held`, and until its plan's own bout is over after that.
    let felled = null;
    let held = false;
    let boutShown = first.k;
    let last = null;
    let rockets = [];
    let hits = [];
    let drawn = 0;
    let firingNow = 0;
    let now = null;
    let shown = true;
    let strong = true;

    /** Lay streak `q` from `a` to `b`, turned to face the seat, at `alpha`. */
    function lay(q, a, b, alpha) {
        const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const toEye = [a[0] - eye[0], a[1] - eye[1], a[2] - eye[2]];
        let sx = d[1] * toEye[2] - d[2] * toEye[1];
        let sy = d[2] * toEye[0] - d[0] * toEye[2];
        let sz = d[0] * toEye[1] - d[1] * toEye[0];
        const n = Math.hypot(sx, sy, sz) || 1;
        sx *= T.width / 2 / n;
        sy *= T.width / 2 / n;
        sz *= T.width / 2 / n;
        positions.set([a[0] - sx, a[1] - sy, a[2] - sz, a[0] + sx, a[1] + sy, a[2] + sz, b[0] - sx, b[1] - sy, b[2] - sz, b[0] + sx, b[1] + sy, b[2] + sz], q * 12);
        // Brighter at its head than its tail.
        for (let v = 0; v < 4; v++) colors[q * 16 + v * 4 + 3] = alpha * (v < 2 ? 0.35 : 1);
    }

    /** Fold streak `q` away. */
    function fold(q) {
        positions.fill(0, q * 12, q * 12 + 12);
        for (let v = 0; v < 4; v++) colors[q * 16 + v * 4 + 3] = 0;
    }

    function sync({ clock, time = clock, delta = 0, strength = 1, calm = false }) {
        strong = strength > 0;
        // Kept in names of its own, and never read back off a three.js object.
        const visible = shown && strong;
        group.visible = visible;
        if (felled && !held && bouts.at(clock).k !== felled.k) felled = null;
        const bout = felled || bouts.at(clock);
        const t = clock - bout.at;
        // A new bout is a new titan, whole again, and nothing of the last
        // one's fight is still in the air.
        if (bout.k !== boutShown) {
            titan.rebuild(bout.build);
            boutShown = bout.k;
            last = null;
            rockets = [];
            hits = [];
        }
        // Put away, it does no work at all (and sets nothing off when it
        // is shown again).
        if (!visible) {
            last = null;
            now = null;
            firingNow = 0;
            return;
        }
        // Where it climbs out, and the ground it breaks there, from the
        // moment the bout begins.
        const rising = bout.moves[0].stride;
        const spot = rising.from;
        // Sized to be read from a kilometer off (config `farfight.breach`):
        // the broken ground, and what is thrown up out of it.
        const size = bout.build.height * F.breach.ground;
        const dusty = bout.build.height * F.breach.dust;
        if (t >= 0 && !bout.never) {
            breaches.breakGround(bout.k, spot, size, rising.dir, { groundAt });
            breaches.grow(bout.k, Math.min(1, t / bout.rise));
        }
        now = titanAt(bout, t, config);
        titan.group.visible = Boolean(now);
        if (now) titan.apply(now.pose, now.place, { share: now.share, crumble: now.crumble });
        const joints = now ? jointsAt(bout, now) : null;
        const aims = now ? bout.posts.map((post) => aimOf(bout, joints, post)) : [];
        const muzzleOf = (post) => [post.x, bout.ground + T.muzzle, post.z];

        // THE DUST ROLLING OUT OF THE PIT while it climbs: a puff every
        // `every` seconds. After a jump of the clock (the opening sets it
        // part way into the climb) the puffs still alive are put back, each
        // as old as it would be, so the dust is already standing.
        const B = config.motes.breach;
        // (A clock that has not moved, a pause or a held moment, has no
        // puff due since the last: it throws nothing.)
        if (motes && t >= 0 && !bout.never) {
            const jumped = last === null || t < last || t - last >= 1;
            const from = jumped ? Math.max(0, t - B.dust.life[1]) : last;
            const floor = groundAt(spot.x, spot.z);
            const share = shareOf(calm);
            for (let n = Math.floor(from / B.every) + 1; n * B.every <= Math.min(t, bout.rise); n++) {
                const puff = climbDustOf(spot, dusty, F.seed + bout.k * 6151 + n, B, share)
                    .map((one) => ({ ...one, at: [one.at[0], one.at[1] + floor, one.at[2]] }));
                motes.emit(puff, time - (t - n * B.every));
            }
        }

        // What began since the last frame. Not after a jump of the clock
        // (a page brought back, an address that starts part way in), which
        // would set off everything at once.
        if (last !== null && t > last && t - last < 1) {
            // Each moment of its climb throws up earth, slabs and dust from
            // the pit, on the hill and not under it; its cracking and its
            // heave light the pit; and the heave is heard.
            const floor = groundAt(spot.x, spot.z);
            config.rise.moments.forEach((moment, i) => {
                const at = moment.at * bout.rise;
                // (Nothing of a climb it was brought down in: fellBout.)
                if (!(at > last && at <= t) || !(at < bout.fallAt)) return;
                const thrown = breachOf(spot, dusty, moment.kind, F.seed + bout.k * 977 + i, config.motes.breach, shareOf(calm));
                if (motes) {
                    motes.emit(thrown.map((one) => ({
                        ...one, at: [one.at[0], one.at[1] + floor, one.at[2]], floor: one.floor === undefined ? undefined : one.floor + floor
                    })), time);
                }
                if (!calm && (moment.kind === 'crack' || moment.kind === 'heave')) breaches.light(spot, size, floor);
                if (moment.kind === 'heave') heard.push({ kind: 'farblow', point: [spot.x, floor, spot.z] });
            });
            for (const move of bout.moves) {
                if (move.kind !== 'strike' || !(move.lands > last && move.lands <= t) || !(move.lands < bout.fallAt)) continue;
                const post = bout.posts[move.post];
                const at = [post.x, bout.ground + 6, post.z];
                if (!calm) bursts.burst(at, 'blow');
                if (motes) motes.emit(puffsAt(at, F.seed + Math.round(move.lands * 97), F.dust), time);
                heard.push({ kind: 'farblow', point: at });
            }
            if (bout.fallAt > last && bout.fallAt <= t && now) heard.push({ kind: 'farfall', point: [now.place.x, now.place.y, now.place.z] });
            const down = bout.fallAt + bout.fallSeconds;
            if (down > last && down <= t && now && motes) motes.emit(puffsAt([now.place.x, bout.ground + 4, now.place.z], F.seed + bout.k, F.fallDust), time);
            bout.posts.forEach((post, i) => {
                if (!firing(bout, post, t, now, F)) return;
                if (post.kind === 'rifles' && !calm) {
                    // Their rounds spark on it, a few a second.
                    const from = Math.floor(last * F.sparks + post.phase);
                    const to = Math.floor(t * F.sparks + post.phase);
                    for (let n = from + 1; n <= to; n++) {
                        const random = seeded(F.seed + post.i * 1009 + n);
                        bursts.burst([aims[i][0] + (random() - 0.5) * 8, aims[i][1] + (random() - 0.5) * 10, aims[i][2] + (random() - 0.5) * 8], 'spark');
                    }
                }
                for (const start of burstsBetween(post, last, t)) {
                    if (post.kind === 'gun') {
                        if (!calm) bursts.burst(muzzleOf(post), 'muzzle');
                        hits.push({ at: start + 0.35, point: aims[i] });
                        heard.push({ kind: 'farshot', point: muzzleOf(post) });
                    } else if (post.kind === 'rockets') {
                        rockets.push({ at: start, from: muzzleOf(post), to: aims[i], seed: F.seed + Math.round(start * 31) });
                    }
                }
            });
            // A gun's round, and each rocket, as it arrives.
            for (const hit of hits.filter((one) => one.at <= t)) {
                if (!calm) bursts.burst(hit.point, 'hit');
                if (motes) motes.emit(puffsAt(hit.point, F.seed + Math.round(hit.at * 53), F.rockets.smoke, 3), time);
            }
            hits = hits.filter((one) => one.at > t);
            for (const rocket of rockets) {
                const u0 = (last - rocket.at) / F.rockets.flight;
                const u1 = (t - rocket.at) / F.rockets.flight;
                if (motes && u1 > 0 && u0 < 1) {
                    // A puff where it is now, now and then.
                    const n0 = Math.floor(Math.max(0, u0) * F.rockets.puffs);
                    const n1 = Math.floor(Math.min(1, u1) * F.rockets.puffs);
                    for (let n = n0 + 1; n <= n1; n++) {
                        const u = n / F.rockets.puffs;
                        const at = rocket.from.map((v, k) => lerp(v, rocket.to[k], u));
                        motes.emit(puffsAt(at, rocket.seed + n, { ...F.rockets.smoke, speed: [0.5, 1.5] }, 1), time);
                    }
                }
                if (u1 >= 1 && u0 < 1) {
                    if (!calm) bursts.burst(rocket.to, 'hit');
                    heard.push({ kind: 'farshot', point: rocket.to });
                }
            }
            rockets = rockets.filter((rocket) => t < rocket.at + F.rockets.flight);
        }
        last = t;

        // The tracers of every post firing now, and every rocket's head.
        drawn = 0;
        firingNow = 0;
        bout.posts.forEach((post, i) => {
            const on = Boolean(now) && firing(bout, post, t, now, F);
            if (on) firingNow += 1;
            const dashes = on && post.kind !== 'rockets' ? tracersOf(post, bout.ground, aims[i], t, T) : [];
            for (let j = 0; j < T.dashes; j++) {
                const q = i * (T.dashes + 1) + j;
                if (dashes[j]) {
                    lay(q, dashes[j].from, dashes[j].to, T.alpha);
                    drawn += 1;
                } else fold(q);
            }
            const rocket = rockets.find((one) => one.from[0] === post.x && one.from[2] === post.z);
            const q = i * (T.dashes + 1) + T.dashes;
            const u = rocket ? (t - rocket.at) / F.rockets.flight : -1;
            if (rocket && u >= 0 && u < 1) {
                const head = rocket.from.map((v, k) => lerp(v, rocket.to[k], u));
                const tail = rocket.from.map((v, k) => lerp(v, rocket.to[k], Math.max(0, u - 0.08)));
                lay(q, tail, head, 1);
                drawn += 1;
            } else fold(q);
        });
        geometry.attributes.position.needsUpdate = true;
        geometry.attributes.color.needsUpdate = true;
        bursts.update(delta, seat);
        breaches.update(delta, seat);
    }

    return {
        group,
        titan,
        tracers,
        bursts,
        breaches,
        sync,
        show(on) {
            shown = Boolean(on);
            group.visible = shown && strong;
            if (!(shown && strong)) last = null;
        },
        /**
         * A RUN IS WON (TASKS T9b): the titan of the bout under way at
         * `clock` falls there and then (farfight.js fellBout), heard and in
         * its own dust, and no next one climbs out while this is held. Once
         * released, the fight goes on when that bout's own time is up.
         */
        fell(clock) {
            const bout = bouts.at(clock);
            // Just after the last moment drawn, so the next frame sees it
            // fall (and hears it).
            const t = clock - bout.at;
            felled = fellBout(bout, last !== null && bout.k === boutShown ? Math.max(t, last + 1e-6) : t);
            held = true;
        },
        release() {
            held = false;
        },
        /** What it did since this was last asked, for the sound. */
        takeHeard() {
            const out = heard;
            heard = [];
            return out;
        },
        state: () => ({
            bout: boutShown,
            felled: Boolean(felled),
            phase: now ? now.phase : null,
            place: now ? { x: now.place.x, y: now.place.y, z: now.place.z, heading: now.place.heading } : null,
            firing: firingNow,
            tracers: drawn,
            rockets: rockets.length,
            shown: shown && strong,
            breaches: breaches.state()
        })
    };
}
