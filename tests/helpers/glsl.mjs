// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A LITTLE GLSL, RUN IN A TEST. Some of what is on the screen is worked out
 * twice, once in JavaScript for the rules and once in the text three.js is
 * given for the graphics card (www/nightmare/js/cabin.js and fog.js). A test
 * that only read the text would catch nothing. This runs it, so that the two
 * can be asked the same question.
 *
 * It knows as much as those few functions need, and throws at the rest: plain
 * arithmetic, `if` and `return`, `cond ? a : b`, floats, and `vec3`s, which it
 * works out one axis at a time.
 */
const HELP = `
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;
const lessThan = (a, b) => (a < b ? 1 : 0);
const { abs, max, min, pow } = Math;
`;

/** Split at commas that are not inside brackets. */
function parts(text) {
    const out = [''];
    let deep = 0;
    for (const c of text) {
        if (c === '(') deep += 1;
        if (c === ')') deep -= 1;
        if (c === ',' && !deep) out.push('');
        else out[out.length - 1] += c;
    }
    return out;
}

/** Every `vec3( ... )` in a line as what it is on one axis. */
function onAxis(line, i, vectors) {
    let out = line;
    for (let at = out.search(/\bvec3\s*\(/); at >= 0; at = out.search(/\bvec3\s*\(/)) {
        const open = out.indexOf('(', at);
        let [end, deep] = [open, 0];
        do { if (out[end] === '(') deep += 1; if (out[end] === ')') deep -= 1; end += 1; } while (deep);
        const list = parts(out.slice(open + 1, end - 1));
        out = `${out.slice(0, at)}(${list.length === 3 ? list[i] : list[0]})${out.slice(end)}`;
    }
    for (const name of vectors) out = out.replace(new RegExp(`\\b${name}\\b(?!\\.)`, 'g'), `${name}.${'xyz'[i]}`);
    return out;
}

/** One GLSL function as a JavaScript one. A `vec3` is `{ x, y, z }`. */
export function runGlsl(text) {
    const [, name, given, body] = text.match(/^float (\w+)\(([^)]*)\) \{\n([\s\S]*)\n\}$/) || [];
    if (!name) throw new Error('not a function this knows');
    const args = given.split(',').map((one) => one.trim().split(/\s+/));
    const vectors = new Set(args.filter(([type]) => type === 'vec3').map(([, one]) => one));
    const lines = body.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
        // (`length( a - b )`, which is the one thing that is not one axis at a time.)
        const plain = line.replace(/length\(([^()]*)\)/g, (_, inside) => `Math.hypot(${[0, 1, 2].map((i) => onAxis(inside, i, vectors)).join(', ')})`);
        const makes = plain.match(/^(vec3 )?(\w+) = (.*);$/);
        if (makes && (makes[1] || vectors.has(makes[2]))) {
            const axes = [0, 1, 2].map((i) => `${'xyz'[i]}: ${onAxis(makes[3], i, vectors)}`);
            const made = `${makes[1] ? 'let ' : ''}${makes[2]} = { ${axes.join(', ')} };`;
            vectors.add(makes[2]);
            return made;
        }
        return plain.replace(/^float /, 'let ');
    });
    // eslint-disable-next-line no-new-func
    return new Function(...args.map(([, one]) => one), `${HELP}${lines.join('\n')}`);
}
