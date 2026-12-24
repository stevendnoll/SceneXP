// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * THE VISITOR'S OWN ARM (www/nightmare/js/handview.js `dressed`, `sided`,
 * 2026-12-23).
 *
 * Steve: "For user's with a custom avatar, could we use their avatar as the
 * player? The only thing we'd see is the arm that gets extended to place a
 * log on the camp fire, but I was hoping we could a. style the arm/hand/
 * clothes to match the avatar; b. use the appropriate arm based on the
 * avatar's handedness. In other words, right-handed avatars should use their
 * right arm to place the logs on the fire, while left-handed avatars should
 * use the left arm (with the left arm being the current behavior)."
 *
 * What is held here is what a visitor would call wrong at a glance: an arm
 * on the wrong side, a right hand with its thumb on the outside, a sleeve
 * that is not the shirt they chose or stops in the wrong place, a white
 * shirt that glows like a lamp by the fire, a hand turned inside out by the
 * mirror. And that a visitor with no avatar has the arm the scene always
 * had. Each look is made by the shared avatar module's own `armOf`, so the
 * two cannot drift apart unnoticed.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { NIGHTMARE_CONFIG: C } = await import('../www/nightmare/js/config.js');
const HV = await import('../www/nightmare/js/handview.js');
const { rgbOf } = await import('../www/nightmare/js/camp.js');
const A = await import('../www/shared/js/avatar-1.0.0.js');

const H = C.hand;
const P = C.camp.woodpile;
const fire = C.fire.at;
const look = (fields = {}) => A.armOf({ ...A.DEFAULT_AVATAR, ...fields });
/** A dressed arm cut with no shading and no wear, so a face is its color. */
const plain = (h) => ({
    ...h, form: { base: 1, fire: 0, sky: 0 }, sleeve: { ...h.sleeve, worn: 0 }, palm: { ...h.palm, worn: 0 }, fingers: { ...h.fingers, shade: 0 }
});
/** Each face of a cut shape: `{ z, color }`, its middle along the part and
 *  its color AS IT IS SHOWN by the sleeve's own material. */
const facesOf = (shape) => {
    const out = [];
    for (let i = 0; i < shape.position.length; i += 9) {
        out.push({
            z: (shape.position[i + 2] + shape.position[i + 5] + shape.position[i + 8]) / 3,
            color: [0, 1, 2].map((k) => shape.color[i + k] * H.glow.sleeve)
        });
    }
    return out;
};
const near = (got, want) => got.every((share, k) => Math.abs(share - want[k]) < 1e-5);
/** A color as it is shown at a glow. */
const shownAt = (hex, glow) => rgbOf(hex).map((share) => share * glow);
const skinOf = (id) => A.colorOf('skin', id);

describe('WHICH ARM: the hand the avatar leads with', () => {
    test('THE SCENE\'S OWN ARM IS ON THE LEFT, and with nothing to dress it in it is the config itself', () => {
        expect(H.shoulder.x).toBeLessThan(0);
        expect(H.rest.x).toBeLessThan(0);
        expect(H.side).toBeUndefined();
        expect(HV.dressed(H, null)).toBe(H);
        expect(HV.dressed(H)).toBe(H);
        expect(HV.dressed(H, 'right')).toBe(H);
        expect(HV.SIDES).toEqual(['left', 'right']);
    });

    test('a right-handed avatar reaches from the right and a left-handed one from the left, which is where the scene\'s own arm is', () => {
        // Most avatars are right-handed: it is the default.
        expect(A.DEFAULT_AVATAR.handedness).toBe('right');
        const right = HV.dressed(H, look());
        expect(right.side).toBe('right');
        expect(right.shoulder.x).toBeCloseTo(-H.shoulder.x, 12);
        expect(right.rest.x).toBeCloseTo(-H.rest.x, 12);
        const left = HV.dressed(H, look({ handedness: 'left' }));
        expect(left.side).toBe('left');
        expect(left.shoulder).toEqual(H.shoulder);
        expect(left.rest).toEqual(H.rest);
        expect(left.hold).toBe(H.hold);
    });

    test('THE OTHER SIDE IS THE SAME ARM IN A MIRROR (`sided`): shoulder, elbow, wrist and the log in the hand, all the way out and all the way back', () => {
        const other = HV.sided(H);
        expect(other.side).toBe('right');
        // Twice is the arm it began as.
        const back = HV.sided(other);
        expect(back.side).toBe('left');
        for (const key of ['shoulder', 'lean', 'rest', 'over', 'elbow']) expect(back[key]).toEqual(H[key]);
        expect(back.hold).toBe(H.hold);
        // The fire is straight ahead, so a mirror leaves it where it is.
        expect(fire.x).toBe(0);
        for (const out of [0, 0.2, 0.5, 0.8, 1]) {
            const mine = HV.armAt(out, H, fire);
            const theirs = HV.armAt(out, other, fire);
            for (const joint of ['shoulder', 'elbow', 'wrist', 'grip', 'aim']) {
                expect(theirs[joint].x).toBeCloseTo(-mine[joint].x, 9);
                expect(theirs[joint].y).toBeCloseTo(mine[joint].y, 9);
                expect(theirs[joint].z).toBeCloseTo(mine[joint].z, 9);
            }
            expect(theirs.bend).toBeCloseTo(mine.bend, 9);
            // On its own side of the visitor the whole way.
            expect(theirs.elbow.x).toBeGreaterThan(0);
            expect(mine.elbow.x).toBeLessThan(0);
        }
    });

    test('CUT, THE RIGHT ARM IS THE LEFT ONE TURNED OVER, corner for corner, and every face of it still faces out', () => {
        const left = HV.armShapes(HV.dressed(H, look({ handedness: 'left' })), P, fire);
        const right = HV.armShapes(HV.dressed(H, look({ handedness: 'right' })), P, fire);
        for (const part of ['upper', 'fore', 'hand', 'log']) {
            expect(right[part].triangles).toBe(left[part].triangles);
            const turned = HV.mirroredArrays(left[part]);
            expect(Array.from(right[part].position)).toEqual(Array.from(turned.position));
            expect(Array.from(right[part].color)).toEqual(Array.from(turned.color));
            // Left for right, and nothing else.
            const sum = (arrays, k) => { let total = 0; for (let i = k; i < arrays.position.length; i += 3) total += arrays.position[i]; return total; };
            expect(sum(right[part], 0)).toBeCloseTo(-sum(left[part], 0), 4);
            expect(sum(right[part], 1)).toBeCloseTo(sum(left[part], 1), 4);
            expect(sum(right[part], 2)).toBeCloseTo(sum(left[part], 2), 4);
            // A FACE TURNED OVER BY A MIRROR IS INSIDE OUT unless it is
            // wound the other way: each one's own winding agrees with the
            // normal cut for it, on both arms.
            for (const arrays of [left[part], right[part]]) {
                let wrong = 0;
                for (let i = 0; i < arrays.position.length; i += 9) {
                    const p = arrays.position;
                    const u = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
                    const v = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
                    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
                    if (n[0] * arrays.normal[i] + n[1] * arrays.normal[i + 1] + n[2] * arrays.normal[i + 2] <= 0) wrong += 1;
                }
                expect(`${part} ${wrong}`).toBe(`${part} 0`);
            }
            // And twice in a mirror is the shape it was.
            expect(Array.from(HV.mirroredArrays(turned).position)).toEqual(Array.from(left[part].position));
            expect(Array.from(HV.mirroredArrays(turned).normal)).toEqual(Array.from(left[part].normal));
        }
    });

    test('A THUMB IS ON THE INSIDE: toward the visitor\'s middle, whichever hand it is', () => {
        // In the hand's own measure its x is toward the visitor's left, so
        // a left hand's thumb, on the visitor's right of it, is on -x.
        const reach = (shape) => {
            let low = 0;
            let high = 0;
            for (let i = 0; i < shape.position.length; i += 3) {
                low = Math.min(low, shape.position[i]);
                high = Math.max(high, shape.position[i]);
            }
            return { low, high };
        };
        const left = reach(HV.armShapes(H, P, fire).hand);
        expect(-left.low).toBeGreaterThan(left.high + 0.01);
        const right = reach(HV.armShapes(HV.sided(H), P, fire).hand);
        expect(right.high).toBeGreaterThan(-right.low + 0.01);
        expect(right.high).toBeCloseTo(-left.low, 6);
    });
});

describe('WHAT IT WEARS: the avatar\'s skin, its shirt as far down the arm as that shirt comes, and what is on its arms', () => {
    const shirt = A.colorOf('shirt', A.DEFAULT_AVATAR.shirt);
    const skin = skinOf(A.DEFAULT_AVATAR.skin);
    const cut = (fields) => {
        const h = plain(HV.dressed(H, look({ handedness: 'left', ...fields })));
        return { h, shapes: HV.armShapes(h, P, fire) };
    };

    test('LONG SLEEVES are the shirt to the wrist, ending in a cuff a shade off it, over a hand in the avatar\'s own skin', () => {
        for (const sleeves of A.SLEEVES.filter((option) => option.long).map((option) => option.id)) {
            const { h, shapes } = cut({ sleeves });
            expect(h.wear.upper).toHaveLength(1);
            expect(h.wear.fore).toHaveLength(1);
            expect(h.wear.cuff).not.toBeNull();
            const glow = HV.clothGlow(rgbOf(shirt), H);
            const along = facesOf(shapes.fore).filter((face) => face.z > 0.02 && face.z < H.fore - H.sleeve.cuff.length - 0.01);
            expect(along.length).toBeGreaterThan(6);
            for (const face of along) expect(near(face.color, shownAt(shirt, glow))).toBe(true);
            for (const face of facesOf(shapes.upper)) expect(near(face.color, shownAt(shirt, glow))).toBe(true);
            // The cuff is not the sleeve's own color, and is not far off it.
            const band = facesOf(shapes.fore).filter((face) => face.z > H.fore - H.sleeve.cuff.length + 0.004);
            expect(band.length).toBeGreaterThan(0);
            for (const face of band) {
                expect(near(face.color, shownAt(shirt, glow))).toBe(false);
                expect(face.color[0] / shownAt(shirt, glow)[0]).toBeGreaterThan(0.5);
                expect(face.color[0] / shownAt(shirt, glow)[0]).toBeLessThan(1.6);
            }
            // The hand: skin, shown as the scene's own hand is.
            for (let i = 0; i < shapes.hand.color.length; i += 3) {
                expect(near([shapes.hand.color[i], shapes.hand.color[i + 1], shapes.hand.color[i + 2]], rgbOf(skin))).toBe(true);
            }
        }
    });

    test('SHORT SLEEVES stop above the elbow: shirt by the shoulder, the avatar\'s skin from there to the fingers, and no cuff', () => {
        for (const sleeves of ['short', 'jersey', 'vneck']) {
            const { h, shapes } = cut({ sleeves, skin: 'brown' });
            expect(A.armOf({ sleeves }).sleeve).toBe('short');
            expect(h.wear.upper.map((stretch) => stretch.to)).toEqual([HV.SLEEVE_TO.short, 1]);
            expect(h.wear.cuff).toBeNull();
            const bare = shownAt(skinOf('brown'), H.glow.palm);
            const cloth = shownAt(shirt, HV.clothGlow(rgbOf(shirt), H));
            const upper = facesOf(shapes.upper);
            const top = upper.filter((face) => face.z < H.upper * 0.3);
            const low = upper.filter((face) => face.z > H.upper * 0.6);
            expect(top.length).toBeGreaterThan(0);
            expect(low.length).toBeGreaterThan(0);
            for (const face of top) expect(near(face.color, cloth)).toBe(true);
            for (const face of low) expect(near(face.color, bare)).toBe(true);
            for (const face of facesOf(shapes.fore)) expect(near(face.color, bare)).toBe(true);
        }
        expect(HV.SLEEVE_TO.short).toBeGreaterThan(0.3);
        expect(HV.SLEEVE_TO.short).toBeLessThan(0.7);
    });

    test('A TANK TOP AND A LEOTARD bare the whole arm, and a bare arm is thinner than a sleeve', () => {
        for (const sleeves of ['tank', 'leotard']) {
            const { h, shapes } = cut({ sleeves, skin: 'deep' });
            expect(h.wear.upper).toHaveLength(1);
            expect(h.wear.upper[0].bare).toBe(true);
            const bare = shownAt(skinOf('deep'), H.glow.palm);
            for (const face of [...facesOf(shapes.upper), ...facesOf(shapes.fore)]) expect(near(face.color, bare)).toBe(true);
        }
        const wide = (shape) => {
            let most = 0;
            for (let i = 0; i < shape.position.length; i += 3) most = Math.max(most, Math.hypot(shape.position[i], shape.position[i + 1]));
            return most;
        };
        const sleeved = cut({ sleeves: 'long' }).shapes;
        const bared = cut({ sleeves: 'tank' }).shapes;
        expect(wide(bared.upper)).toBeLessThan(wide(sleeved.upper) * 0.9);
        expect(wide(bared.fore)).toBeLessThan(wide(sleeved.fore) * 0.9);
        expect(wide(bared.upper)).toBeGreaterThan(wide(sleeved.upper) * 0.75);
    });

    test('LONG GLOVES are the hand and the forearm in the glove\'s color, and under a long sleeve only the hand', () => {
        // (Not the layers' red, which is the default shirt's own rust to
        // the last digit, and would pass for the sleeve.)
        const green = A.colorOf('armwearColor', 'green');
        expect(green).not.toBe(shirt);
        const glove = shownAt(green, HV.clothGlow(rgbOf(green), H));
        const bare = cut({ sleeves: 'tank', armwear: 'longGloves', armwearColor: 'green' });
        for (const face of facesOf(bare.shapes.fore)) expect(near(face.color, glove)).toBe(true);
        expect(bare.h.wear.cuff).toBeNull();
        // The hand is drawn by the palm's material, at the palm's glow.
        const handOf = (shapes) => [shapes.hand.color[0], shapes.hand.color[1], shapes.hand.color[2]].map((share) => share * H.glow.palm);
        expect(near(handOf(bare.shapes), glove)).toBe(true);
        // The upper arm is still skin.
        for (const face of facesOf(bare.shapes.upper)) expect(near(face.color, shownAt(skin, H.glow.palm))).toBe(true);
        const sleeved = cut({ sleeves: 'long', armwear: 'longGloves', armwearColor: 'green' });
        expect(near(handOf(sleeved.shapes), glove)).toBe(true);
        const cloth = shownAt(shirt, HV.clothGlow(rgbOf(shirt), H));
        expect(facesOf(sleeved.shapes.fore).filter((face) => near(face.color, cloth)).length).toBeGreaterThan(6);
        expect(facesOf(sleeved.shapes.fore).filter((face) => near(face.color, glove))).toHaveLength(0);
    });

    test('ARM WARMERS are on the forearm and not the hand, THERMAL SLEEVES cover whatever the shirt leaves, FISHNET ones darken it, and none of them shows under a long sleeve', () => {
        const purple = A.colorOf('armwearColor', 'purple');
        const layer = shownAt(purple, HV.clothGlow(rgbOf(purple), H));
        const bare = shownAt(skin, H.glow.palm);
        const warm = cut({ sleeves: 'short', armwear: 'armWarmers', armwearColor: 'purple' });
        const fore = facesOf(warm.shapes.fore);
        expect(fore.filter((face) => face.z > H.fore * 0.4 && face.z < H.fore - 0.05).every((face) => near(face.color, layer))).toBe(true);
        expect(fore.filter((face) => face.z > H.fore * 0.4 && face.z < H.fore - 0.05).length).toBeGreaterThan(3);
        expect(near([0, 1, 2].map((k) => warm.shapes.hand.color[k]), rgbOf(skin))).toBe(true);
        const thermal = cut({ sleeves: 'short', armwear: 'thermalSleeves', armwearColor: 'purple' });
        for (const face of facesOf(thermal.shapes.fore)) expect(near(face.color, layer)).toBe(true);
        expect(facesOf(thermal.shapes.upper).filter((face) => face.z > H.upper * 0.6).every((face) => near(face.color, layer))).toBe(true);
        const net = cut({ sleeves: 'tank', armwear: 'fishnetSleeves', armwearColor: 'black' });
        for (const face of facesOf(net.shapes.fore)) {
            expect(face.color[0]).toBeLessThan(bare[0] * 0.75);
            expect(face.color[0]).toBeGreaterThan(bare[0] * 0.25);
        }
        // Under a long sleeve the arm is the shirt, whatever is under it.
        const cloth = shownAt(shirt, HV.clothGlow(rgbOf(shirt), H));
        for (const armwear of ['armWarmers', 'thermalSleeves', 'fishnetSleeves']) {
            const covered = cut({ sleeves: 'long', armwear, armwearColor: 'purple' });
            for (const face of facesOf(covered.shapes.upper)) expect(near(face.color, cloth)).toBe(true);
            expect(near([0, 1, 2].map((k) => covered.shapes.hand.color[k]), rgbOf(skin))).toBe(true);
        }
        expect(HV.ARMWEAR).toEqual(A.ARMWEAR.map((option) => option.id));
    });

    test('ANY COLOR THE AVATAR PAGE TAKES: a custom shirt and a custom skin are the ones on the arm', () => {
        const { shapes } = cut({ sleeves: 'short', shirt: 'x2266cc', skin: 'x8a5a3c' });
        const top = facesOf(shapes.upper).filter((face) => face.z < H.upper * 0.3);
        for (const face of top) expect(near(face.color, shownAt(0x2266cc, HV.clothGlow(rgbOf(0x2266cc), H)))).toBe(true);
        for (const face of facesOf(shapes.fore)) expect(near(face.color, shownAt(0x8a5a3c, H.glow.palm))).toBe(true);
    });
});

describe('BY THE FIRE: no shirt is a hole in the picture, and none is a lamp', () => {
    test('black cloth is shown as the scene\'s own dark sleeve is, cloth as bright as skin is shown as skin is, and it only ever falls between', () => {
        expect(HV.clothGlow([0, 0, 0], H)).toBe(H.glow.sleeve);
        expect(HV.clothGlow([1, 1, 1], H)).toBe(H.glow.palm);
        expect(HV.clothGlow(rgbOf(H.palm.color), H)).toBeCloseTo(H.glow.palm, 9);
        expect(HV.clothGlow(rgbOf(H.sleeve.color), H)).toBeGreaterThan(H.glow.sleeve * 0.85);
        let last = Infinity;
        for (let gray = 0; gray <= 1.0001; gray += 0.05) {
            const glow = HV.clothGlow([gray, gray, gray], H);
            expect(glow).toBeLessThanOrEqual(last + 1e-12);
            expect(glow).toBeGreaterThanOrEqual(H.glow.palm);
            expect(glow).toBeLessThanOrEqual(H.glow.sleeve);
            last = glow;
        }
    });

    test('EVERY SHIRT THERE IS, as it is shown: none darker than the scene\'s own sleeve, and none brighter than white is', () => {
        const least = Math.max(...shownAt(H.sleeve.color, H.glow.sleeve)) * 0.5;
        for (const option of A.SHIRTS) {
            const shown = shownAt(option.color, HV.clothGlow(rgbOf(option.color), H));
            expect(`${option.id} ${Math.max(...shown) >= least}`).toBe(`${option.id} true`);
            expect(`${option.id} ${Math.max(...shown) <= H.glow.palm + 1e-9}`).toBe(`${option.id} true`);
        }
        for (const hex of [0x000000, 0x050505, 0x101012]) {
            // Black is still seen: as much as nothing can be.
            expect(HV.clothGlow(rgbOf(hex), H)).toBeGreaterThan(H.glow.sleeve * 0.95);
        }
    });
});

describe('ITS HAND, AND ITS ARM', () => {
    test('a hand is HALF as far from standard as the avatar\'s own, bigger or smaller, and nonsense is a standard hand', () => {
        const sized = (handSize) => HV.dressed(H, look({ handSize }));
        expect(sized('standard').palm.width).toBeCloseTo(H.palm.width, 12);
        expect(sized('standard').fingers.width).toEqual(H.fingers.width);
        const ratio = (id) => A.optionOf(A.HAND_SIZES, id).scale / A.optionOf(A.HAND_SIZES, 'standard').scale;
        for (const id of A.HAND_SIZES.map((option) => option.id)) {
            const k = 1 + (ratio(id) - 1) / 2;
            const got = sized(id);
            expect(got.palm.width).toBeCloseTo(H.palm.width * k, 9);
            expect(got.palm.length).toBeCloseTo(H.palm.length * k, 9);
            expect(got.palm.thick).toBeCloseTo(H.palm.thick * k, 9);
            got.fingers.thick.forEach((thick, i) => expect(thick).toBeCloseTo(H.fingers.thick[i] * k, 9));
            got.thumb.radius.forEach((radius, i) => expect(radius).toBeCloseTo(H.thumb.radius[i] * k, 9));
        }
        expect(sized('xl').palm.width).toBeGreaterThan(sized('small').palm.width * 1.25);
        expect(sized('xl').palm.width).toBeLessThan(H.palm.width * 1.3);
        for (const hand of [NaN, undefined, 'big', Infinity]) expect(HV.dressed(H, { ...look(), hand }).palm.width).toBe(H.palm.width);
        expect(HV.dressed(H, { ...look(), hand: 99 }).palm.width).toBeCloseTo(H.palm.width * 1.3, 9);
        expect(HV.dressed(H, { ...look(), hand: -4 }).palm.width).toBeCloseTo(H.palm.width * 0.8, 9);
    });

    test('an arm with muscles is thicker, and a standard one is the scene\'s own', () => {
        expect(HV.dressed(H, look({ muscles: 'standard' })).sleeve.radius).toEqual(H.sleeve.radius);
        const athletic = HV.dressed(H, look({ muscles: 'athletic' })).sleeve.radius[0];
        const buff = HV.dressed(H, look({ muscles: 'buff' })).sleeve.radius[0];
        expect(athletic).toBeGreaterThan(H.sleeve.radius[0] * 1.04);
        expect(buff).toBeGreaterThan(athletic * 1.04);
        expect(buff).toBeLessThan(H.sleeve.radius[0] * 1.3);
        expect(HV.dressed(H, { ...look(), muscles: 'enormous' }).sleeve.radius).toEqual(H.sleeve.radius);
    });

    test('EVERY AVATAR THERE CAN BE HAS AN ARM: each shirt with each thing worn on an arm, each hand, both sides, cut with no corner missing and as many triangles as the scene\'s own', () => {
        const own = HV.armShapes(H, P, fire);
        let cut = 0;
        A.SLEEVES.forEach((sleeves, i) => {
            A.ARMWEAR.forEach((armwear, j) => {
                const fields = {
                    sleeves: sleeves.id, armwear: armwear.id, armwearColor: A.LAYER_COLORS[(i + j) % A.LAYER_COLORS.length].id,
                    handSize: A.HAND_SIZES[(i + j) % A.HAND_SIZES.length].id, handedness: (i + j) % 2 ? 'left' : 'right',
                    muscles: A.MUSCLES[(i + 2 * j) % A.MUSCLES.length].id, skin: A.SKINS[(i * 3 + j) % A.SKINS.length].id,
                    shirt: A.SHIRTS[(i + j * 2) % A.SHIRTS.length].id
                };
                const h = HV.dressed(H, look(fields));
                for (const list of [h.wear.upper, h.wear.fore]) {
                    expect(list.length).toBeGreaterThan(0);
                    expect(list[list.length - 1].to).toBe(1);
                    for (let k = 1; k < list.length; k++) expect(list[k].to).toBeGreaterThan(list[k - 1].to);
                }
                const shapes = HV.armShapes(h, P, fire);
                for (const part of ['upper', 'fore', 'hand', 'log']) {
                    expect(shapes[part].triangles).toBe(own[part].triangles);
                    for (const name of ['position', 'normal', 'color']) {
                        expect(`${sleeves.id} ${armwear.id} ${part} ${name} ${shapes[part][name].every(Number.isFinite)}`).toBe(`${sleeves.id} ${armwear.id} ${part} ${name} true`);
                    }
                    expect(shapes[part].color.every((share) => share >= 0)).toBe(true);
                }
                cut += 1;
            });
        });
        expect(cut).toBe(A.SLEEVES.length * A.ARMWEAR.length);
    });

    test('a look that says nothing, or says it wrongly, is the scene\'s own colors on the side it names', () => {
        const blank = HV.dressed(H, {});
        expect(blank.side).toBe('left');
        expect(blank.wear.upper[0].color).toBe(H.sleeve.color);
        expect(blank.palm.width).toBe(H.palm.width);
        const odd = HV.dressed(H, { handed: 'right', skin: 'pink', shirt: null, sleeve: 'cape', armwear: 'wings', armwearColor: {}, hand: 'huge', muscles: 7 });
        expect(odd.side).toBe('right');
        expect(odd.wear.upper).toHaveLength(1);
        expect(odd.wear.upper[0].color).toBe(H.sleeve.color);
        const shapes = HV.armShapes(odd, P, fire);
        for (const part of ['upper', 'fore', 'hand', 'log']) expect(shapes[part].position.every(Number.isFinite)).toBe(true);
    });
});

describe('IN THE SCENE: the arm is dressed after the scene is up, and can be undressed', () => {
    let THREE;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
    });
    const made = (first = null) => {
        const scene = new THREE.Scene();
        return { scene, view: HV.createHandView(scene, C, first) };
    };
    const out = (view) => {
        view.update(0, { feed: 1, fuel: 1 });
        return { palm: view.palm.position.x, log: view.log.position.x, shown: view.group.visible };
    };

    test('with nothing saved it is the scene\'s own arm, from the left, cut from the config itself', () => {
        const { view } = made();
        expect(view.hand()).toBe(C.hand);
        const at = out(view);
        expect(at.shown).toBe(true);
        expect(at.palm).toBeLessThan(0);
        const own = HV.armShapes(H, P, fire);
        expect(Array.from(view.palm.geometry.attributes.position.array)).toEqual(Array.from(own.hand.position));
        expect(Array.from(view.fore.geometry.attributes.color.array)).toEqual(Array.from(own.fore.color));
    });

    test('DRESSED, it is put away first, then cut again on the avatar\'s side, and the log is in that hand', () => {
        const { view } = made();
        expect(out(view).shown).toBe(true);
        const side = view.dress(look());
        expect(side).toBe('right');
        // Put away: an arm does not change its sleeve half way to the fire.
        expect(view.group.visible).toBe(false);
        expect(view.log.visible).toBe(false);
        expect(view.state).toMatchObject({ out: 0, holding: false, tossed: null });
        expect(view.hand().side).toBe('right');
        const want = HV.armShapes(HV.dressed(H, look()), P, fire);
        for (const [mesh, arrays] of [[view.upper, want.upper], [view.fore, want.fore], [view.palm, want.hand], [view.log, want.log]]) {
            expect(Array.from(mesh.geometry.attributes.position.array)).toEqual(Array.from(arrays.position));
            expect(Array.from(mesh.geometry.attributes.color.array)).toEqual(Array.from(arrays.color));
            expect(mesh.geometry.attributes.position.count).toBe(arrays.triangles * 3);
        }
        const at = out(view);
        expect(at.palm).toBeGreaterThan(0);
        expect(at.shown).toBe(true);
        // The log goes on from that hand.
        view.update(1 / 60, { feed: 1, fed: true, fuel: 1 });
        expect(view.state.tossed.from.x).toBeCloseTo(HV.armAt(1, HV.dressed(H, look()), fire).grip.x, 9);
        expect(view.state.tossed.from.x).toBeCloseTo(-HV.armAt(1, HV.dressed(H, look({ handedness: 'left' })), fire).grip.x, 9);
    });

    test('a left-handed avatar is dressed where the arm always was, and with no look it is the scene\'s own again', () => {
        const { view } = made();
        expect(view.dress(look({ handedness: 'left', sleeves: 'tank' }))).toBe('left');
        expect(out(view).palm).toBeLessThan(0);
        expect(Array.from(view.fore.geometry.attributes.color.array)).not.toEqual(Array.from(HV.armShapes(H, P, fire).fore.color));
        expect(view.dress(null)).toBe('left');
        expect(view.hand()).toBe(C.hand);
        expect(Array.from(view.fore.geometry.attributes.color.array)).toEqual(Array.from(HV.armShapes(H, P, fire).fore.color));
        expect(Array.from(view.palm.geometry.attributes.position.array)).toEqual(Array.from(HV.armShapes(H, P, fire).hand.position));
    });

    test('A SIDE CAN BE ASKED FOR (a local address, qa.js `?arm=`): the scene\'s own arm from the right, and a right-handed avatar\'s from the left', () => {
        const { view } = made();
        expect(view.dress(null, 'right')).toBe('right');
        expect(out(view).palm).toBeGreaterThan(0);
        expect(view.hand().wear).toBeUndefined();
        expect(Array.from(view.fore.geometry.attributes.color.array)).toEqual(Array.from(HV.mirroredArrays(HV.armShapes(H, P, fire).fore).color));
        expect(view.dress(look(), 'left')).toBe('left');
        expect(out(view).palm).toBeLessThan(0);
        expect(view.hand().wear).toBeDefined();
        // A side nobody has is no side.
        expect(view.dress(look(), 'middle')).toBe('right');
        // And a view can be made dressed from the first.
        expect(made(look()).view.hand().side).toBe('right');
    });

    test('NEITHER ARM SHOWS ITS CUT END: from every view a log can go on from, the right arm\'s sleeve begins behind the eye as the left one\'s does', async () => {
        const S = await import('../www/nightmare/js/stage.js');
        const FR = await import('../www/nightmare/js/fire.js');
        const DEG = Math.PI / 180;
        const inView = (ndc) => ndc.z < 1 && ndc.z > -1 && Math.abs(ndc.x) < 1 && Math.abs(ndc.y) < 1;
        const views = [];
        for (let yaw = -24; yaw <= 24; yaw += 4) {
            for (let pitch = -48; pitch <= 0; pitch += 4) {
                const view = { yaw: yaw * DEG, pitch: pitch * DEG };
                if (FR.onFire(view, C)) views.push(view);
            }
        }
        expect(views.length).toBeGreaterThan(40);
        for (const fields of [{}, { sleeves: 'tank', muscles: 'buff', handSize: 'xl' }]) {
            const { scene, view } = made(look(fields));
            expect(view.hand().side).toBe('right');
            let seen = 0;
            for (const aspect of [16 / 9, 32 / 9, 9 / 19.5]) {
                const { camera } = S.buildScene(C, { aspect });
                for (const reach of [0.25, 0.6, 1]) {
                    view.reset();
                    view.update(0, { feed: reach });
                    scene.updateMatrixWorld(true);
                    const at = view.upper.geometry.attributes.position;
                    const ends = [];
                    for (let i = 0; i < at.count; i++) {
                        if (at.getZ(i) < -C.hand.sleeve.back + 0.005) ends.push(new THREE.Vector3(at.getX(i), at.getY(i), at.getZ(i)).applyMatrix4(view.upper.matrixWorld));
                    }
                    expect(ends.length).toBeGreaterThan(0);
                    for (const one of views) {
                        S.aimCamera(camera, one.yaw, one.pitch);
                        camera.updateMatrixWorld(true);
                        if (ends.some((corner) => inView(corner.clone().project(camera)))) seen += 1;
                    }
                }
            }
            expect(seen).toBe(0);
        }
    });
});
