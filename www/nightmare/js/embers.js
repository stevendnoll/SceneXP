// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * embers.js - what comes up off the fire: where every ember and every spark
 * is, and how brightly it glows (TASKS N8). PURE: no three.js, so it is
 * tested without a browser. emberview.js draws it.
 *
 * EMBERS rise all night, a few at a time, as many as the fire is fed. Where
 * one is depends on nothing but the clock, so there is no state to keep and
 * none to reset between nights.
 *
 * SPARKS ARE AN ANSWER TO SOMETHING. They go up all at once when a log
 * lands, or when a burning stick is pulled out or comes down, and that is
 * the point of them: a visitor who feeds the fire sees the fire take it.
 *
 * PICTURE ONLY. None of it is light by the rule, and none of it lights
 * anything: a handful of dots, far too small to be a flash.
 */

import { seeded } from './woods.min.js';

const TURN = Math.PI * 2;
const between = (pair, k) => pair[0] + (pair[1] - pair[0]) * k;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** The embers, each with its own life, path and turn. `E` is the config's
 *  `fire.embers`. */
export function emberList(E, count = E.count) {
    const random = seeded(E.seed);
    return Array.from({ length: count }, () => ({
        life: between(E.life, random()),
        rise: between(E.rise, random()),
        out: E.out * Math.sqrt(random()),
        angle: random() * TURN,
        phase: random(),
        sway: [random() * TURN, random() * TURN]
    }));
}

/**
 * Where an ember is at `t` seconds, from the fire's own middle on the
 * ground, and how far through its life it is: `{ x, y, z, age }`, `age` 0 to
 * 1. It slows as it climbs, strays more the higher it is, and is carried
 * the way the wind blows (`toward`, a bearing) by a `gust`.
 */
export function emberAt(ember, t, E, toward = 0, gust = 0) {
    const age = (((t / ember.life + ember.phase) % 1) + 1) % 1;
    const high = 1 - (1 - age) ** 1.6;
    const carried = E.drift * clamp01(gust) * age * age;
    const stray = E.stray * age;
    return {
        x: Math.cos(ember.angle) * ember.out + Math.sin(age * 5 + ember.sway[0]) * stray + Math.sin(toward) * carried,
        y: E.from + ember.rise * high * (1 - 0.25 * clamp01(gust)),
        z: Math.sin(ember.angle) * ember.out + Math.sin(age * 4 + ember.sway[1]) * stray - Math.cos(toward) * carried,
        age
    };
}

/**
 * How brightly the `i`th of `count` embers glows, 0 to 1: up quickly, and
 * down all the way to nothing by the end of its life, and only if the fire
 * has that many in it (`fuel`). `drawn` is how far a knock has the fire
 * down.
 */
export function emberGlow(age, i, count, fuel, drawn = 0) {
    // Fewer as the fire burns down, the last one to go fading out.
    const has = clamp01(clamp01(fuel) ** 0.7 * (count + 1) - i);
    const life = Math.min(1, age * 8) * (1 - age) ** 1.4;
    return has * life * (1 - clamp01(drawn));
}

/** How hot something is at `age` through its life, as three shares of the
 *  three `colors`: new, older, nearly gone. */
export function heatOf(age) {
    const k = clamp01(age) * 2;
    return k < 1 ? [1 - k, k, 0] : [0, 2 - k, k - 1];
}

// ---- Sparks -----------------------------------------------------------------------

/** No sparks yet, and room for `most` at once. */
export function createSparks(E, most = E.sparks.most) {
    return { list: [], most, random: seeded(E.seed + 1) };
}

/**
 * Throw `count` sparks up from `at` ({ x, y, z }), in the world. With no
 * room left the oldest make way. Returns how many there are now.
 */
export function throwSparks(sparks, at, count, E) {
    const S = E.sparks;
    const R = sparks.random;
    for (let i = 0; i < count; i++) {
        const way = R() * TURN;
        const aside = S.aside * Math.sqrt(R());
        sparks.list.push({
            from: { x: at.x, y: at.y, z: at.z },
            vx: Math.cos(way) * aside, vy: between(S.up, R()), vz: Math.sin(way) * aside,
            life: between(S.life, R()), age: 0
        });
    }
    if (sparks.list.length > sparks.most) sparks.list.splice(0, sparks.list.length - sparks.most);
    return sparks.list.length;
}

/** The sparks `dt` seconds on: each older, and the spent ones gone. */
export function stepSparks(sparks, dt) {
    for (const spark of sparks.list) spark.age += dt;
    sparks.list = sparks.list.filter((spark) => spark.age < spark.life);
    return sparks.list.length;
}

/**
 * Where a spark is: `{ x, y, z, age }`, `age` 0 to 1 of its life. The air
 * slows it and it falls, a `gust` takes it, and it never goes under the
 * ground.
 */
export function sparkAt(spark, E, toward = 0, gust = 0) {
    const S = E.sparks;
    const t = spark.age;
    const gone = (1 - Math.exp(-S.drag * t)) / S.drag;
    const carried = E.drift * clamp01(gust) * t * t;
    return {
        x: spark.from.x + spark.vx * gone + Math.sin(toward) * carried,
        y: Math.max(0.01, spark.from.y + spark.vy * gone - S.fall * t * t / 2),
        z: spark.from.z + spark.vz * gone - Math.cos(toward) * carried,
        age: spark.life > 0 ? clamp01(t / spark.life) : 1
    };
}
