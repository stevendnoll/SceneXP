// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The bay (www/titan/js/sea.js): the waves as arithmetic, the shader text
 * written from the same table, and the mesh on both flanks.
 *
 * THE SHADER IS A STRING, AND NOTHING CHECKS A STRING BUT A TEST. There is no
 * GPU here, so the surface that is drawn cannot be run. What can be held is
 * that the text carries the very numbers `waveAt` uses, wave by wave, and
 * that the lines of three's own shader it is hung on are still there.
 */
import { loadRealThree } from './helpers/real-three.mjs';

const { TITAN_CONFIG: CONFIG } = await import('../www/titan/js/config.js');
const {
    FADE_FROM, waveNumbers, greatest, steepness, waveAt, glsl, seaChunk, spliceSea, coastRange, reachesWater, firstWetBearing,
    rayRanges, TUCK, seaGrid, createSea, shipAt, grazeOf, sparkOf, sunWay, shineAt, breakerStations, crestAt, breakOf
} = await import('../www/titan/js/sea.js');
const { onSpit, landHalf } = await import('../www/titan/js/world.js');
const { weatherAt } = await import('../www/titan/js/weather.js');

const DEG = Math.PI / 180;
const SEA = CONFIG.sea;

describe('the waves, as numbers', () => {
    const numbers = waveNumbers(SEA);

    test('each wave is its length, its height and the way it travels', () => {
        expect(numbers).toHaveLength(SEA.waves.length);
        numbers.forEach((n, i) => {
            const wave = SEA.waves[i];
            expect(n.k).toBeCloseTo(Math.PI * 2 / wave.length, 12);
            // Deep water: a longer wave runs faster.
            expect(n.w).toBeCloseTo(Math.sqrt(SEA.gravity * n.k), 12);
            expect(n.up).toBe(wave.height / 2);
            expect(n.along).toBeCloseTo(wave.height / 2 * wave.sharp, 12);
            expect(Math.hypot(n.dx, n.dz)).toBeCloseTo(1, 12);
            // A bearing of zero is straight ahead of the gun, down -Z.
            expect(Math.atan2(n.dx, -n.dz)).toBeCloseTo(wave.bearing, 12);
            expect(n.reach).toBe(wave.reach);
        });
        const speed = numbers.map((n) => n.w / n.k);
        for (let i = 1; i < speed.length; i++) expect(speed[i]).toBeLessThan(speed[i - 1]);
    });

    test('THE SEA NEVER REACHES THE AIRFIELD: its highest crest is under the ground the titans walk on', () => {
        expect(greatest(SEA)).toBeCloseTo(SEA.waves.reduce((n, w) => n + w.height / 2, 0), 12);
        expect(SEA.level + greatest(SEA)).toBeLessThan(-0.3);
        // And it is a real sea: more than two meters from still water.
        expect(greatest(SEA)).toBeGreaterThan(2);
    });

    test('it is steep enough to read as rough, and no crest folds over on itself', () => {
        expect(steepness(SEA)).toBeCloseTo(numbers.reduce((n, w) => n + w.k * w.along, 0), 12);
        expect(steepness(SEA)).toBeGreaterThan(0.3);
        expect(steepness(SEA)).toBeLessThan(0.8);
    });

    test('GERSTNER, NOT SINES: the water is carried forward at a crest and back in a trough', () => {
        const one = { ...SEA, waves: [{ length: 40, height: 2, bearing: 90 * DEG, sharp: 0.8, reach: 5000 }] };
        const [n] = waveNumbers(one);
        // A quarter of a wave on from a rising node is the crest.
        const crest = waveAt(40 / 4, 0, 0, 1, one);
        const trough = waveAt(-40 / 4, 0, 0, 1, one);
        const node = waveAt(0, 0, 0, 1, one);
        expect(crest.y).toBeCloseTo(1, 9);
        expect(trough.y).toBeCloseTo(-1, 9);
        expect(node.y).toBeCloseTo(0, 9);
        // At the node the water is furthest forward (the way the wave
        // travels, +X here), and at crest and trough it is where it rests.
        expect(node.x).toBeCloseTo(n.along, 9);
        expect(crest.x).toBeCloseTo(0, 9);
        expect(node.z).toBeCloseTo(0, 9);
        // So the surface between node and crest is squeezed into less room
        // than between trough and node: narrow crests, broad troughs.
        const rise = (10 + crest.x) - (0 + node.x);
        const fall = (0 + node.x) - (-10 + trough.x);
        expect(rise).toBeLessThan(fall);
    });

    test('it travels: the same shape a moment later, further along the way it is going', () => {
        const one = { ...SEA, waves: [{ length: 40, height: 2, bearing: 90 * DEG, sharp: 0.8, reach: 5000 }] };
        const [n] = waveNumbers(one);
        const speed = n.w / n.k;
        const a = waveAt(3, 0, 0, 1, one);
        const b = waveAt(3 + speed * 1.5, 0, 1.5, 1, one);
        expect(b.y).toBeCloseTo(a.y, 9);
        expect(b.x).toBeCloseTo(a.x, 9);
        // Across the way it travels, nothing changes.
        expect(waveAt(3, 25, 0, 1, one).y).toBeCloseTo(a.y, 9);
    });

    test('the sea\'s size scales all of it, and a sea of no size is still water', () => {
        const full = waveAt(210, -90, 3.3, 1, SEA);
        const half = waveAt(210, -90, 3.3, 0.5, SEA);
        expect(half.y).toBeCloseTo(full.y / 2, 12);
        expect(half.x).toBeCloseTo(full.x / 2, 12);
        expect(half.z).toBeCloseTo(full.z / 2, 12);
        const none = waveAt(210, -90, 3.3, 0, SEA);
        expect(Math.abs(none.x) + Math.abs(none.y) + Math.abs(none.z)).toBe(0);
        expect(Math.abs(full.y)).toBeGreaterThan(0.01);
    });

    test('it never stands higher than its greatest, anywhere, at any moment', () => {
        let high = 0;
        for (let i = 0; i < 4000; i++) {
            const y = waveAt(150 + (i * 37) % 400, -((i * 53) % 500), i * 0.173, 1, SEA).y;
            high = Math.max(high, Math.abs(y));
        }
        expect(high).toBeLessThanOrEqual(greatest(SEA) + 1e-9);
        // And somewhere it gets most of the way there.
        expect(high).toBeGreaterThan(greatest(SEA) * 0.6);
    });

    test('A WAVE IS FADED OUT BEFORE THE MESH IS TOO COARSE TO CARRY IT: whole to most of its reach, and gone at it', () => {
        const one = { ...SEA, waves: [{ length: 12, height: 1, bearing: 0, sharp: 0.5, reach: 300 }] };
        // A point at each distance, chosen on a crest.
        const heightAt = (range) => {
            let best = 0;
            for (let d = 0; d < 12; d += 0.25) best = Math.max(best, Math.abs(waveAt(0, -(range + d), 0, 1, one).y));
            return best;
        };
        expect(heightAt(100)).toBeCloseTo(0.5, 3);
        expect(heightAt(300 * FADE_FROM - 14)).toBeCloseTo(0.5, 3);
        expect(heightAt(300)).toBe(0);
        expect(heightAt(400)).toBe(0);
        const mid = heightAt(300 * (FADE_FROM + 1) / 2 - 6);
        expect(mid).toBeGreaterThan(0.1);
        expect(mid).toBeLessThan(0.4);
        // The shortest waves are the first to go.
        const reaches = SEA.waves.map((w) => w.reach);
        const lengths = SEA.waves.map((w) => w.length);
        for (let i = 1; i < reaches.length; i++) {
            expect(lengths[i]).toBeLessThan(lengths[i - 1]);
            expect(reaches[i]).toBeLessThan(reaches[i - 1]);
        }
    });
});

describe('IT READS AS WATER (Steve\'s look at T6: "The water doesn\'t really read as water - could we have higher waves?")', () => {
    const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

    test('HIGHER WAVES: a long swell three times the height of the first sea\'s tallest wave, and slow, as large water is', () => {
        const swell = SEA.waves[0];
        // The first sea's tallest was two meters, fifty-eight from crest to crest.
        expect(swell.height).toBeGreaterThanOrEqual(6);
        expect(swell.length).toBeGreaterThan(120);
        expect(SEA.waves[1].height).toBeGreaterThanOrEqual(4);
        // A crest of it takes about ten seconds to pass a point.
        const period = Math.PI * 2 / waveNumbers(SEA)[0].w;
        expect(period).toBeGreaterThan(8);
        expect(period).toBeLessThan(12);
        // And the opening's sea, at its own size, already stands taller
        // than the whole of the first sea did in its storm.
        expect(swell.height * CONFIG.weather.sea.calm).toBeGreaterThan(2 * 1.2);
        // From the seat, three hundred meters out, the opening's swell is
        // more than half a degree from trough to crest: a dozen pixels.
        expect(Math.atan2(swell.height * CONFIG.weather.sea.calm, 300) / DEG).toBeGreaterThan(0.5);
    });

    test('the water is set low enough for it: the highest crest of the largest sea is still under the airfield', () => {
        expect(SEA.level).toBeLessThan(-8);
        expect(SEA.level + greatest(SEA)).toBeLessThan(-0.3);
    });

    test('ITS COLOR IS WATER\'S, not a gray a shade off the runway: blue and green well over red, and far from the ground\'s', () => {
        const [r, g, b] = rgb(SEA.color);
        expect(b).toBeGreaterThan(r * 2);
        expect(g).toBeGreaterThan(r * 1.8);
        for (const other of [CONFIG.world.ground.color, CONFIG.world.runway.color, CONFIG.world.ridge.color]) {
            const o = rgb(other);
            expect(Math.hypot(o[0] - r, o[1] - g, o[2] - b)).toBeGreaterThan(45);
            // And not a gray: the ground and the runway are warm, red over blue.
            expect(o[0]).toBeGreaterThan(o[2]);
        }
    });

    test('IT IS A MIRROR AT A GLANCING ANGLE: flat water far off takes nearly all of the sky\'s light, and the face of a swell turned to the eye hardly any', () => {
        const shine = SEA.shine;
        const toEyeFrom = (range) => { const a = Math.atan2(CONFIG.seat.eyeHeight - SEA.level, range); return [0, Math.sin(a), Math.cos(a)]; };
        const tilted = (degrees) => [0, Math.cos(degrees * DEG), Math.sin(degrees * DEG)];
        const flat = grazeOf([0, 1, 0], toEyeFrom(300), shine);
        const far = grazeOf([0, 1, 0], toEyeFrom(900), shine);
        const face = grazeOf(tilted(25), toEyeFrom(300), shine);
        const back = grazeOf(tilted(-8), toEyeFrom(300), shine);
        expect(flat).toBeGreaterThan(0.7);
        expect(far).toBeGreaterThan(flat);
        expect(face).toBeLessThan(0.25);
        expect(back).toBeGreaterThan(flat);
        // Square on, none of it.
        expect(grazeOf([0, 1, 0], [0, 1, 0], shine)).toBe(0);
        // The sky's light is not the sky's amber, which on water would be
        // the color of the ground beside it: it is cooler, blue over red.
        const [r, , b] = rgb(shine.tint);
        expect(b).toBeGreaterThan(r);
        const fog = rgb(CONFIG.fog.color);
        expect(fog[0]).toBeGreaterThan(fog[2]);
    });

    test('THE SUN GLITTERS where a facet throws it at the eye: bright looking toward the sun over flat water, and nothing looking away', () => {
        const shine = SEA.shine;
        const sun = sunWay(CONFIG.light);
        expect(Math.hypot(...sun)).toBeCloseTo(1, 12);
        expect(sun[1]).toBeCloseTo(Math.sin(CONFIG.light.sun.elevation), 12);
        // The sun is ahead and low, behind the city.
        expect(sun[2]).toBeLessThan(-0.9);
        // A facet on the line toward the sun, looking back at the eye.
        const toward = (bearing, range) => {
            const point = [range * Math.sin(bearing), SEA.level, -range * Math.cos(bearing)];
            const eye = [0 - point[0], CONFIG.seat.eyeHeight - point[1], 0 - point[2]];
            const length = Math.hypot(...eye);
            return eye.map((v) => v / length);
        };
        const at = sparkOf([0, 1, 0], sun, toward(CONFIG.light.sun.bearing, 400), shine);
        const aside = sparkOf([0, 1, 0], sun, toward(CONFIG.light.sun.bearing + 60 * DEG, 400), shine);
        expect(at).toBeGreaterThan(0.5);
        expect(aside).toBeLessThan(0.02);
        // A facet turned the right way throws all of it.
        const eye = toward(-40 * DEG, 300);
        const half = [sun[0] + eye[0], sun[1] + eye[1], sun[2] + eye[2]];
        const length = Math.hypot(...half);
        expect(sparkOf(half.map((v) => v / length), sun, eye, shine)).toBeCloseTo(1, 9);
    });

    test('in the storm the sky\'s light on the water thins and the glitter goes out, since the storm has covered the sun', () => {
        const shine = SEA.shine;
        expect(shineAt(0, shine)).toEqual({ sky: shine.sky, glint: shine.glint });
        expect(shineAt(1, shine).sky).toBeCloseTo(shine.sky * shine.storm, 12);
        expect(shineAt(1, shine).glint).toBe(0);
        expect(shineAt(0.5, shine).sky).toBeLessThan(shine.sky);
        expect(shineAt(0.5, shine).sky).toBeGreaterThan(shine.sky * shine.storm);
        expect(shineAt(7, shine)).toEqual(shineAt(1, shine));
    });

    test('the shader\'s shine is those two, from the facet\'s own normal, added over what the lights give the water', () => {
        const text = seaChunk(SEA).shine;
        expect(text).toContain('vec3 seaView = normalize( vViewPosition );');
        expect(text).toContain(`float seaGraze = pow( 1.0 - clamp( dot( normal, seaView ), 0.0, 1.0 ), ${glsl(SEA.shine.power)} );`);
        expect(text).toContain('vec3 seaSunView = normalize( ( viewMatrix * vec4( uSeaSun, 0.0 ) ).xyz );');
        expect(text).toContain(`float seaSpark = pow( max( dot( normal, normalize( seaSunView + seaView ) ), 0.0 ), ${glsl(SEA.shine.sharp)} );`);
        expect(text).toContain('totalEmissiveRadiance += uSeaSky * seaGraze + uSeaGlint * seaSpark;');
        // Every name it uses is one it declares or one three declares.
        const declared = seaChunk(SEA).tail;
        for (const name of ['uSeaSky', 'uSeaGlint', 'uSeaSun']) expect(declared).toContain(`uniform vec3 ${name};`);
        // Balanced, and every line ends its statement.
        for (const line of text.split('\n')) expect(line.trim().endsWith(';')).toBe(true);
        expect(text.split('(').length).toBe(text.split(')').length);
    });
});

describe('IT BREAKS ON THE LAND', () => {
    const B = SEA.breakers;
    const stations = breakerStations(CONFIG);

    test('a station every so many meters along each edge of the spit, on the land\'s own edge, the water read just off it', () => {
        const each = Math.floor((B.to - B.from) / B.every) + 1;
        expect(stations).toHaveLength(each * 2);
        for (const station of stations) {
            expect(Math.abs(station.x)).toBeCloseTo(landHalf(-station.z, station.side, CONFIG), 9);
            expect(Math.sign(station.x)).toBe(station.side);
            expect(onSpit(station.x - station.side * 0.5, station.z, CONFIG)).toBe(true);
            expect(onSpit(station.out[0], station.out[1], CONFIG)).toBe(false);
            // Ahead of the gun, where the frame can find it.
            expect(-station.z).toBeGreaterThanOrEqual(B.from);
            expect(-station.z).toBeLessThanOrEqual(B.to);
        }
        expect(breakerStations(CONFIG)).toEqual(stations);
    });

    test('A CREST BREAKS AT ITS TOP, ONCE: it was rising, it has stopped, and it stopped over the mark', () => {
        const over = B.at + 0.1;
        expect(breakOf(over - 0.05, over, over - 0.01, 100, B)).toBeGreaterThan(0);
        // Still rising: not yet.
        expect(breakOf(over - 0.05, over, over + 0.01, 100, B)).toBe(0);
        // Falling the whole while: its top is past.
        expect(breakOf(over + 0.05, over, over - 0.05, 100, B)).toBe(0);
        // A top under the mark is a swell and not a breaker.
        expect(breakOf(B.at - 0.1, B.at - 0.02, B.at - 0.05, 100, B)).toBe(0);
        // And a station rests between.
        expect(breakOf(over - 0.05, over, over - 0.01, B.rest - 0.1, B)).toBe(0);
    });

    test('a bigger crest breaks harder, and one that reaches the full mark is all of it', () => {
        const hard = (top) => breakOf(top - 0.02, top, top - 0.01, 100, B);
        expect(hard(B.at)).toBeCloseTo(0.3, 9);
        expect(hard((B.at + B.full) / 2)).toBeGreaterThan(hard(B.at));
        expect(hard(B.full)).toBeCloseTo(1, 9);
        expect(hard(B.full + 0.3)).toBe(1);
    });

    /** How many breakers a sea of a size throws in two minutes. */
    function breaksIn(size, seconds = 120) {
        const state = stations.map(() => ({ earlier: null, before: null, last: -Infinity }));
        let count = 0;
        for (let t = 0; t < seconds; t += 1 / 30) {
            stations.forEach((station, i) => {
                const after = crestAt(station, t, size, SEA);
                const one = state[i];
                if (one.earlier !== null && breakOf(one.earlier, one.before, after, t - one.last, B) > 0) { count += 1; one.last = t; }
                one.earlier = one.before;
                one.before = after;
            });
        }
        return count;
    }

    test('NEVER STILL AND NEVER A FIREHOSE: a breaker somewhere every few seconds in the opening\'s sea, more in the storm, and none on flat water', () => {
        const calm = breaksIn(CONFIG.weather.sea.calm);
        const storm = breaksIn(1);
        expect(calm / 120).toBeGreaterThan(0.15);
        expect(calm / 120).toBeLessThan(0.8);
        expect(storm).toBeGreaterThan(calm * 1.5);
        expect(storm / 120).toBeLessThan(2);
        expect(breaksIn(0)).toBe(0);
    });
});

describe('the shader, written from the same table', () => {
    const chunk = seaChunk(SEA);

    test('a number is written the way GLSL reads one', () => {
        expect(glsl(3)).toBe('3.00000');
        expect(glsl(-0.5)).toBe('-0.50000');
        expect(glsl(1 / 3)).toBe('0.33333');
        expect(glsl(1200)).toBe('1200.00000');
    });

    test('ONE BLOCK A WAVE, CARRYING THAT WAVE\'S OWN NUMBERS, in the order of the table', () => {
        let from = 0;
        for (const n of waveNumbers(SEA)) {
            const turn = `float turn = ${glsl(n.k)} * ( ${glsl(n.dx)} * p.x + ${glsl(n.dz)} * p.z ) - ${glsl(n.w)} * uSeaTime;`;
            const at = chunk.head.indexOf(turn, from);
            expect([turn, at > from - 1 && at >= 0]).toEqual([turn, true]);
            const block = chunk.head.slice(at, chunk.head.indexOf('}', at));
            expect(block).toContain(`o.x += fade * ${glsl(n.along * n.dx)} * c;`);
            expect(block).toContain(`o.z += fade * ${glsl(n.along * n.dz)} * c;`);
            expect(block).toContain(`o.y += fade * ${glsl(n.up)} * sin( turn );`);
            const fade = `float fade = 1.0 - smoothstep( ${glsl(n.reach * FADE_FROM)}, ${glsl(n.reach)}, far );`;
            expect(chunk.head.lastIndexOf(fade, at)).toBeGreaterThanOrEqual(from);
            from = at + 1;
        }
        expect(chunk.head.split('float turn =')).toHaveLength(SEA.waves.length + 1);
    });

    test('the distance a wave fades by is measured from the gun, and the whole of it is scaled by the sea\'s size', () => {
        expect(chunk.head).toContain('float far = length( p.xz );');
        expect(chunk.head).toContain('return o * uSeaSize;');
        expect(chunk.head).toContain('uniform float uSeaTime;');
        expect(chunk.head).toContain('uniform float uSeaSize;');
    });

    test('a vertex is moved by the wave, and how high it stands is handed on as a share of the greatest height', () => {
        expect(chunk.move).toContain('vec3 seaMove = seaWave( transformed );');
        expect(chunk.move).toContain('transformed += seaMove;');
        expect(chunk.move).toContain(`vSeaCrest = seaMove.y / ${glsl(greatest(SEA))};`);
    });

    test('THE TOPS OF THE WAVES ARE WHITE: foam from the config\'s share of the greatest height to its other', () => {
        expect(chunk.foam).toBe(`diffuseColor.rgb = mix( diffuseColor.rgb, uSeaFoam, smoothstep( ${glsl(SEA.cap[0])}, ${glsl(SEA.cap[1])}, vSeaCrest ) );`);
        expect(SEA.cap[0]).toBeLessThan(SEA.cap[1]);
        // The opening's sea, at its own size, has hardly a white top on it,
        // and the storm's has plenty.
        expect(weatherAt(0, CONFIG.weather).sea).toBeLessThan(SEA.cap[1]);
        expect(SEA.cap[1]).toBeLessThan(1);
    });

    test('the text is the arithmetic: read back out of the shader, the numbers give the same surface as waveAt', () => {
        // The shader cannot be run here, so its constants are read out of
        // its text and the same sum is done with them.
        const blocks = chunk.head.split('{').slice(2).map((text) => {
            const n = (pattern) => Number(pattern.exec(text)[1]);
            const turn = /float turn = (-?[\d.]+) \* \( (-?[\d.]+) \* p\.x \+ (-?[\d.]+) \* p\.z \) - (-?[\d.]+) \* uSeaTime/.exec(text);
            return {
                r0: n(/smoothstep\( (-?[\d.]+),/), r1: n(/smoothstep\( -?[\d.]+, (-?[\d.]+),/),
                k: Number(turn[1]), dx: Number(turn[2]), dz: Number(turn[3]), w: Number(turn[4]),
                ox: n(/o\.x \+= fade \* (-?[\d.]+)/), oz: n(/o\.z \+= fade \* (-?[\d.]+)/), oy: n(/o\.y \+= fade \* (-?[\d.]+)/)
            };
        });
        expect(blocks).toHaveLength(SEA.waves.length);
        const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
        for (const [x, z, t] of [[160, -40, 0], [-220, -310, 4.2], [300, 80, 11.7], [-150, -20, 0.6]]) {
            const out = { x: 0, y: 0, z: 0 };
            const far = Math.hypot(x, z);
            for (const b of blocks) {
                const fade = 1 - step(b.r0, b.r1, far);
                const turn = b.k * (b.dx * x + b.dz * z) - b.w * t;
                out.x += fade * b.ox * Math.cos(turn);
                out.z += fade * b.oz * Math.cos(turn);
                out.y += fade * b.oy * Math.sin(turn);
            }
            const want = waveAt(x, z, t, 1, SEA);
            // The text keeps five places, and a phase is a number in the
            // hundreds times one of them.
            expect(out.y).toBeCloseTo(want.y, 1);
            expect(out.x).toBeCloseTo(want.x, 1);
            expect(out.z).toBeCloseTo(want.z, 1);
        }
    });
});

describe('the mesh on both flanks', () => {
    test('A RAY FROM THE GUN LEAVES THE LAND ONCE: how far along it the water begins, on either flank', () => {
        for (const side of [-1, 1]) {
            for (const bearing of [45, 60, 75, 90, 105, 120]) {
                const b = bearing * DEG;
                const coast = coastRange(b, side, CONFIG);
                const at = (range) => [side * range * Math.sin(b), -range * Math.cos(b)];
                expect(onSpit(...at(coast - 0.5), CONFIG)).toBe(true);
                expect(onSpit(...at(coast + 0.5), CONFIG)).toBe(false);
                // And it does not come back onto the spit further out.
                for (let range = coast + 5; range < SEA.mesh.far; range += 7) expect(onSpit(...at(range), CONFIG)).toBe(false);
                expect(reachesWater(b, side, CONFIG)).toBe(true);
            }
        }
        // Square to the left of the gun, the water is the land's half width
        // away, and the apron keeps it further off on the right.
        expect(coastRange(90 * DEG, -1, CONFIG)).toBeCloseTo(landHalf(0, -1, CONFIG), 3);
        expect(coastRange(90 * DEG, 1, CONFIG)).toBeCloseTo(landHalf(0, 1, CONFIG), 3);
        // Straight ahead a ray is on the runway all the way to the city's
        // waterfront, where the spit ends and there is no water.
        expect(coastRange(0, -1, CONFIG)).toBeCloseTo(CONFIG.world.spit.shore, 3);
        expect(reachesWater(0, -1, CONFIG)).toBe(false);
        expect(reachesWater(10 * DEG, 1, CONFIG)).toBe(false);
    });

    test('A RING ROUND THE GUN CAN CROSS THE APRON\'S EDGE TWICE, which is why the mesh is rays', () => {
        // The fault a mesh of rings had. At 360 meters on the right flank:
        // water, then the apron's corner, then water again.
        const at = (bearing) => onSpit(360 * Math.sin(bearing * DEG), -360 * Math.cos(bearing * DEG), CONFIG);
        expect([at(30), at(47), at(57), at(80)]).toEqual([true, false, true, false]);
    });

    test('the rays begin where the first one reaches water, the same on both flanks out there', () => {
        for (const side of [-1, 1]) {
            const first = firstWetBearing(side, CONFIG);
            expect(reachesWater(first - 0.01, side, CONFIG)).toBe(false);
            expect(reachesWater(first + 0.01, side, CONFIG)).toBe(true);
        }
        // Out by the fog the apron is long gone, and the flanks are mirrors.
        expect(firstWetBearing(1, CONFIG)).toBeCloseTo(firstWetBearing(-1, CONFIG), 6);
        // Inside a desktop frame at rest, which sees 45 degrees either way.
        expect(firstWetBearing(-1, CONFIG) / DEG).toBeLessThan(40);
        expect(firstWetBearing(-1, CONFIG) / DEG).toBeGreaterThan(30);
    });

    test('along a ray the vertices are close together near the gun and wider apart further out', () => {
        const ranges = rayRanges(140, 646, 54);
        expect(ranges).toHaveLength(55);
        expect(ranges[0]).toBeCloseTo(140, 9);
        expect(ranges[54]).toBeCloseTo(646, 9);
        for (let i = 2; i < ranges.length; i++) {
            expect(ranges[i] - ranges[i - 1]).toBeGreaterThan(ranges[i - 1] - ranges[i - 2]);
        }
        // Near the gun a vertex is a few meters from the next, which is what
        // the shortest wave needs.
        expect(ranges[1] - ranges[0]).toBeLessThan(SEA.waves[SEA.waves.length - 1].length / 2);
        // WITH NO FOG THE MESH'S FAR EDGE IS IN PLAIN VIEW: it reaches past
        // the city's waterfront, and every wave has faded to nothing by
        // then, so moving water gives way to still water with no edge.
        expect(SEA.mesh.far).toBeGreaterThan(CONFIG.world.spit.shore * 1.5);
        for (const wave of SEA.waves) expect(wave.reach).toBeLessThanOrEqual(SEA.mesh.far);
        expect(waveAt(-SEA.mesh.far, 0, 7.3, 1, SEA)).toEqual({ x: 0, y: 0, z: 0 });
    });

    test('EVERY VERTEX IS AT STILL WATER, and all but the first of each ray, tucked under the land\'s edge, are over water', () => {
        const grid = seaGrid(CONFIG);
        const per = grid.rings + 1;
        const count = grid.positions.length / 3;
        expect(count).toBe(2 * (grid.columns + 1) * per);
        let wet = 0;
        let land = 0;
        let tucked = 0;
        for (let i = 0; i < count; i++) {
            const x = grid.positions[i * 3];
            const z = grid.positions[i * 3 + 2];
            expect(grid.positions[i * 3 + 1]).toBeCloseTo(SEA.level, 5);
            const along = i % per;
            if (onSpit(x, z, CONFIG)) {
                land += 1;
                // Only what is tucked under the land's edge: no further in
                // from the coast along its own ray than the tuck.
                const side = x < 0 ? -1 : 1;
                const coast = coastRange(Math.atan2(Math.abs(x), -z), side, CONFIG);
                expect(coast - Math.hypot(x, z)).toBeLessThanOrEqual(TUCK + 1e-3);
                if (along === 0) tucked += 1;
            } else {
                wet += 1;
                expect(Math.hypot(x, z)).toBeLessThanOrEqual(SEA.mesh.far + 1e-3);
            }
        }
        expect(wet).toBeGreaterThan(count * 0.9);
        // Every ray begins under the land, so no gap shows at the edge.
        expect(tucked).toBe(2 * (grid.columns + 1));
        expect(land).toBeGreaterThanOrEqual(tucked);
        expect(TUCK).toBeGreaterThan(2);
    });

    test('both flanks, round to behind the frame, and every triangle faces up', () => {
        const grid = seaGrid(CONFIG);
        const xs = [];
        let behind = 0;
        for (let i = 0; i < grid.positions.length; i += 3) {
            xs.push(grid.positions[i]);
            if (grid.positions[i + 2] > 0) behind += 1;
        }
        expect(xs.filter((x) => x < 0).length).toBe(xs.length / 2);
        expect(behind).toBeGreaterThan(100);
        expect(SEA.mesh.behind).toBeGreaterThan((CONFIG.seat.yawLimit / DEG + 46) * DEG);
        expect(grid.index.length).toBe(2 * grid.rings * grid.columns * 6);
        let flipped = 0;
        for (let i = 0; i < grid.index.length; i += 3) {
            const p = (n) => [grid.positions[grid.index[i + n] * 3], grid.positions[grid.index[i + n] * 3 + 2]];
            const [a, b, c] = [p(0), p(1), p(2)];
            // The normal's Y, from the two edges on the ground plan.
            const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
            if (!(up > 0)) flipped += 1;
        }
        expect(flipped).toBe(0);
    });

    test('a phone gets a coarser mesh over the same water', () => {
        const desk = seaGrid(CONFIG);
        const phone = seaGrid(CONFIG, { mobile: true });
        expect(phone.rings).toBe(SEA.mesh.mobile.rings);
        expect(phone.columns).toBe(SEA.mesh.mobile.columns);
        expect(phone.positions.length).toBeLessThan(desk.positions.length / 2);
        const reach = (grid) => Math.max(...Array.from({ length: grid.positions.length / 3 }, (_, i) => Math.hypot(grid.positions[i * 3], grid.positions[i * 3 + 2])));
        expect(reach(phone)).toBeCloseTo(reach(desk), 3);
    });
});

describe('A SHIP RIDES IT (TASKS T6)', () => {
    const SHIP = SEA.ship;
    // The sea at its largest, and larger than it ever is.
    const wild = 1;

    test('it is in the bay, all of it: off the left flank, clear of the land and of every lane', () => {
        const fx = Math.sin(SHIP.heading);
        const fz = -Math.cos(SHIP.heading);
        for (const along of [-0.5, -0.25, 0, 0.25, 0.5]) {
            for (const across of [-0.5, 0.5]) {
                const x = SHIP.x + fx * along * SHIP.length - fz * across * SHIP.beam;
                const z = SHIP.z + fz * along * SHIP.length + fx * across * SHIP.beam;
                expect(onSpit(x, z, CONFIG)).toBe(false);
                // And not a hair off the seawall: a hull's width of water.
                expect(-x - landHalf(-z, -1, CONFIG)).toBeGreaterThan(SHIP.beam);
            }
        }
        // Near enough to be a ship and not a speck (more than five degrees
        // long from the seat), and well inside the reach of the two biggest
        // waves, which do most of the lifting, so it rides a swell that is
        // still whole there.
        const range = Math.hypot(SHIP.x, SHIP.z);
        expect(2 * Math.atan2(SHIP.length / 2, range)).toBeGreaterThan(5 * Math.PI / 180);
        for (const wave of SEA.waves.slice(0, 2)) expect(range).toBeLessThan(wave.reach * 0.85);
    });

    test('IT SITS ON THE WATER THAT IS DRAWN: lifted to the middle of the four heights under it, at every moment and in every sea', () => {
        const fx = Math.sin(SHIP.heading);
        const fz = -Math.cos(SHIP.heading);
        const reach = SHIP.length * 0.36;
        for (const size of [CONFIG.weather.sea.calm, CONFIG.weather.sea.full, wild]) {
            for (const seconds of [0, 1.7, 9.3, 44, 301.5]) {
                const at = shipAt(seconds, size, CONFIG);
                const y = (px, pz) => waveAt(px, pz, seconds, size, SEA).y;
                const bow = y(SHIP.x + fx * reach, SHIP.z + fz * reach);
                const stern = y(SHIP.x - fx * reach, SHIP.z - fz * reach);
                const starboard = y(SHIP.x - fz * SHIP.beam / 2, SHIP.z + fx * SHIP.beam / 2);
                const port = y(SHIP.x + fz * SHIP.beam / 2, SHIP.z - fx * SHIP.beam / 2);
                expect(at.y).toBeCloseTo(SEA.level + (bow + stern + starboard + port) / 4, 9);
                // Bow higher than stern is bow up, and it goes no further
                // than the water under it does.
                expect(Math.sign(at.pitch)).toBe(Math.sign(bow - stern));
                expect(Math.tan(at.pitch) * reach * 2).toBeCloseTo(bow - stern, 9);
                expect(at.roll - SHIP.list).toBeCloseTo(Math.atan2(port - starboard, SHIP.beam), 9);
                expect([at.x, at.z, at.heading]).toEqual([SHIP.x, SHIP.z, SHIP.heading]);
            }
        }
    });

    test('it moves with the sea and lies still on a flat one, always on its list, and never so far over that it would be on its side', () => {
        const flat = shipAt(12, 0, CONFIG);
        expect(flat.y).toBeCloseTo(SEA.level, 9);
        expect(flat.pitch).toBeCloseTo(0, 9);
        expect(flat.roll).toBeCloseTo(SHIP.list, 9);
        const heights = new Set();
        let most = 0;
        for (let seconds = 0; seconds < 60; seconds += 0.5) {
            const at = shipAt(seconds, wild, CONFIG);
            heights.add(at.y.toFixed(2));
            most = Math.max(most, Math.abs(at.roll), Math.abs(at.pitch));
        }
        expect(heights.size).toBeGreaterThan(20);
        expect(most).toBeLessThan(0.6);
        expect(SHIP.list).toBeGreaterThan(0.05);
    });
});

describe('as it is built, on real three.js', () => {
    let THREE;
    let scene;
    let sea;
    beforeAll(async () => {
        THREE = await loadRealThree();
        globalThis.THREE = THREE;
        scene = new THREE.Scene();
        sea = createSea(scene, CONFIG);
        scene.updateMatrixWorld(true);
    });
    afterAll(() => { delete globalThis.THREE; });

    test('THE FIVE LINES OF THREE\'S OWN SHADER IT HANGS ON ARE STILL THERE, and the sea is spliced in after each', () => {
        const lambert = THREE.ShaderLib.lambert;
        const shader = { vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader, uniforms: {} };
        expect(spliceSea(shader, SEA)).toBe(true);
        const chunk = seaChunk(SEA);
        expect(shader.vertexShader).toContain(`#include <common>\n${chunk.head}`);
        expect(shader.vertexShader).toContain(`#include <begin_vertex>\n\t${chunk.move}`);
        expect(shader.fragmentShader).toContain(`#include <common>\n${chunk.tail}`);
        expect(shader.fragmentShader).toContain(`#include <color_fragment>\n\t${chunk.foam}`);
        expect(shader.fragmentShader).toContain(`#include <emissivemap_fragment>\n\t${chunk.shine}`);
        // The move comes before three projects the vertex, so the fog and
        // the flat shading are worked out from where the water really is.
        expect(shader.vertexShader.indexOf(chunk.move)).toBeLessThan(shader.vertexShader.indexOf('#include <project_vertex>'));
        expect(shader.vertexShader.indexOf(chunk.move)).toBeLessThan(shader.vertexShader.indexOf('#include <fog_vertex>'));
        // Flat shading takes its normals from the moved surface.
        expect(THREE.ShaderChunk.normal_fragment_begin).toContain('dFdx( vViewPosition )');
    });

    test('a shader missing any one of the five is left exactly as it was, and says so', () => {
        const lambert = THREE.ShaderLib.lambert;
        for (const [which, line] of [['vertexShader', '#include <common>'], ['vertexShader', '#include <begin_vertex>'], ['fragmentShader', '#include <common>'], ['fragmentShader', '#include <color_fragment>'], ['fragmentShader', '#include <emissivemap_fragment>']]) {
            const shader = { vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader, uniforms: {} };
            shader[which] = shader[which].replace(line, '// reworded');
            const before = { ...shader };
            expect(spliceSea(shader, SEA)).toBe(false);
            expect(shader.vertexShader).toBe(before.vertexShader);
            expect(shader.fragmentShader).toBe(before.fragmentShader);
        }
    });

    test('the material is three\'s own, flat shaded, and takes the stage\'s fog: no exception is made for the sea', () => {
        const material = sea.mesh.material;
        expect(material.isMeshLambertMaterial).toBe(true);
        expect(material.flatShading).toBe(true);
        expect(material.fog).toBe(true);
        expect(material.userData.selfFog).toBeUndefined();
        expect(material.color.getHex(THREE.SRGBColorSpace)).toBe(SEA.color);
        // Compiling it hands the shader the sea's own uniforms.
        const lambert = THREE.ShaderLib.lambert;
        const shader = { vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader, uniforms: {} };
        material.onBeforeCompile(shader);
        expect(shader.uniforms.uSeaTime).toBe(sea.uniforms.uSeaTime);
        expect(shader.uniforms.uSeaSize).toBe(sea.uniforms.uSeaSize);
        expect(shader.uniforms.uSeaFoam.value.getHex(THREE.SRGBColorSpace)).toBe(SEA.foam);
        expect(material.customProgramCacheKey()).toBe('titan-sea');
        // Its vertices move in the shader, so it is never culled by where
        // they rest.
        expect(sea.mesh.frustumCulled).toBe(false);
    });

    test('THE SEA THROWS SPRAY INTO THE POOL IT WAS GIVEN, where a crest came in, at the moment on the spray\'s own clock', async () => {
        const { createMoteView } = await import('../www/titan/js/moteview.js');
        const own = new THREE.Scene();
        const motes = createMoteView(own, CONFIG);
        const sprayed = createSea(own, CONFIG, { motes });
        expect(sprayed.stations).toHaveLength(breakerStations(CONFIG).length);
        // A minute of the storm's sea, with the spray's clock an hour ahead.
        for (let step = 0; step <= 60 * 30; step++) sprayed.update(step / 30, 1, 1, 3600 + step / 30);
        expect(sprayed.broke()).toBeGreaterThan(20);
        const state = motes.state();
        expect(state.emitted).toBeGreaterThan(sprayed.broke() * 4);
        expect(state.solid).toBe(0);
        // Still in the air: thrown at the spray's time, not the sea's.
        motes.update(3660, { x: 0, y: CONFIG.seat.eyeHeight, z: 0 }, 0.5);
        expect(motes.state().soft).toBeGreaterThan(0);
        // With no pool it breaks all the same, and throws nothing.
        const dry = createSea(new THREE.Scene(), CONFIG);
        for (let step = 0; step <= 60 * 30; step++) dry.update(step / 30, 1, 1);
        expect(dry.broke()).toBe(sprayed.broke());
        // A clock that goes back is a new start: nothing breaks on the jump.
        const before = dry.broke();
        dry.update(0, 1, 1);
        dry.update(1 / 30, 1, 1);
        expect(dry.broke()).toBe(before);
    });

    test('the still water beyond the mesh is the same water: the same material, so no line shows where one gives way to the other', () => {
        expect(sea.still.material).toBe(sea.mesh.material);
        const lambert = THREE.ShaderLib.lambert;
        const shader = { vertexShader: lambert.vertexShader, fragmentShader: lambert.fragmentShader, uniforms: {} };
        sea.mesh.material.onBeforeCompile(shader);
        for (const name of ['uSeaSky', 'uSeaGlint', 'uSeaSun']) expect(shader.uniforms[name]).toBe(sea.uniforms[name]);
        expect(sea.uniforms.uSeaSun.value.toArray()).toEqual(sunWay(CONFIG.light));
        // The shine follows the weather.
        const other = createSea(new THREE.Scene(), CONFIG);
        other.update(1, 0.8, 0);
        const bright = other.uniforms.uSeaSky.value.r;
        expect(other.uniforms.uSeaGlint.value.r).toBeGreaterThan(0);
        other.update(2, 0.8, 1);
        expect(other.uniforms.uSeaGlint.value.r).toBe(0);
        expect(other.uniforms.uSeaSky.value.r).toBeLessThan(bright);
        expect(other.uniforms.uSeaSky.value.r).toBeGreaterThan(0);
        // A WON RUN'S CLEAR DAY (TASKS T9b): the bay takes the blue sky into
        // its shine and its water, by as much as the day has come, and is
        // its own again after.
        const seen = (color) => color.getHex(THREE.SRGBColorSpace);
        const D = CONFIG.weather.clear.sea;
        other.update(3, 0.3, 0, 3, 1);
        expect(seen(other.mesh.material.color)).toBe(D.water);
        const sky = new THREE.Color(D.tint).multiplyScalar(other.uniforms.uSeaSky.value.b / new THREE.Color(D.tint).b);
        expect(other.uniforms.uSeaSky.value.r).toBeCloseTo(sky.r, 9);
        expect(other.uniforms.uSeaSky.value.b).toBeGreaterThan(other.uniforms.uSeaSky.value.r);
        other.update(4, 0.3, 0, 4, 0.5);
        expect(seen(other.mesh.material.color)).not.toBe(D.water);
        expect(seen(other.mesh.material.color)).not.toBe(SEA.color);
        other.update(5, 0.3, 0, 5);
        expect(seen(other.mesh.material.color)).toBe(SEA.color);
        expect(other.uniforms.uSeaSky.value.r).toBeCloseTo(new THREE.Color(SEA.shine.tint).r * other.uniforms.uSeaSky.value.b / new THREE.Color(SEA.shine.tint).b, 9);
    });

    test('update hands the clock and the sea\'s size to the shader', () => {
        expect(sea.uniforms.uSeaSize.value).toBe(CONFIG.weather.sea.calm);
        sea.update(12.5, 0.8);
        expect(sea.uniforms.uSeaTime.value).toBe(12.5);
        expect(sea.uniforms.uSeaSize.value).toBe(0.8);
    });

    test('the mesh is the grid, and there is still water under and beyond it, lower than any trough', () => {
        const grid = seaGrid(CONFIG);
        expect(sea.mesh.geometry.getAttribute('position').count).toBe(grid.positions.length / 3);
        expect(sea.mesh.geometry.index.count).toBe(grid.index.length);
        const still = new THREE.Box3().setFromObject(sea.still);
        expect(still.max.y).toBeLessThan(SEA.level - greatest(SEA));
        expect(still.max.y).toBeGreaterThan(SEA.level - greatest(SEA) - 1);
        // Out past the city, for when the fog lifts.
        expect(still.min.z).toBeLessThanOrEqual(-(CONFIG.world.spit.shore + CONFIG.world.spit.cityDeep));
        expect(sea.still.material.fog).toBe(true);
        // The ship's mesh goes where the arithmetic says, bow to its heading.
        sea.update(9.3, 0.8);
        const at = shipAt(9.3, 0.8, CONFIG);
        expect(sea.ship.position.toArray()).toEqual([at.x, at.y, at.z]);
        sea.ship.updateMatrixWorld(true);
        const bow = new THREE.Vector3(0, 0, -1).transformDirection(sea.ship.matrixWorld);
        expect(bow.x).toBeGreaterThan(0);
        expect(Math.atan2(bow.x, -bow.z)).toBeCloseTo(at.heading, 1);
        // Listing to starboard: its starboard side (+x of the hull) is down.
        const starboard = new THREE.Vector3(1, 0, 0).transformDirection(sea.ship.matrixWorld);
        expect(Math.sign(starboard.y)).toBe(-Math.sign(at.roll));
        expect(sea.ship.material.fog).toBe(true);
        // The still water, the mesh, and the ship that rides it (T6).
        expect(scene.getObjectByName('bay').children.map((child) => child.name)).toEqual(['sea-far', 'sea', 'ship']);
    });
});
