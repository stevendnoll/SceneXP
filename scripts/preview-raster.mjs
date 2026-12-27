// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * preview-raster.mjs - a small software rasterizer with a depth buffer, and a
 * PNG writer, for checking a real three.js model by eye without a browser
 * (the "a preview renderer beats guessing" lesson). Moved here from
 * scripts/dance-preview.mjs on 2026-10-24 so scripts/avatar-preview.mjs can
 * draw the same way.
 *
 * It draws the model's own triangles through a real three.js camera, four
 * samples a pixel, AS THREE WOULD: shaded by the vertex normals blended
 * across each triangle, a single-sided material's back faces culled (and a
 * double-sided one's lit from their own side), and a sun's shadow cast from
 * its own depth map (2026-10-24: flat-shaded by each triangle's own face
 * normal, drawing every side, it could not show a solid built inside out,
 * which in the browser drew only its inner surface and shaded itself: the
 * hair's scalp showing through, and the hair dark on top). Lighting is still
 * rough: one sun, flat ambient, no tone mapping. The shapes are exact.
 *
 * A transparent material is blended over what is behind it at its opacity,
 * after everything opaque, writes no depth and casts no shadow (as three
 * draws it).
 *
 * A material's `map`, when it is a DataTexture (the hair's strands,
 * 2026-10-25), is read at each pixel's uv (nearest texel, wrapping as the
 * texture says) and multiplied into the color, as three does; any other
 * kind of texture is ignored.
 *
 * On the lights' path only (2026-12-16, for the campfire's camp and its
 * figures' eyes): a material with `vertexColors` is colored by its
 * vertices, an instance by its own `instanceColor`, and a mesh blended with
 * AdditiveBlending is added to the frame. The other path draws none of the
 * three, as before.
 *
 * AND A SKY, on that path only (2026-12-22, for the campfire's moon and
 * clouds): what has a `renderOrder` under zero is drawn before everything
 * else, least first, points with it; a blended material's picture is read
 * between its texels, and moved by its `offset`; and a corner's color runs
 * across its triangle, where it was one flat color for the whole of it.
 *
 * Uses the global THREE (tests/helpers/real-three.mjs's loadRealThree).
 */

import { deflateSync } from 'node:zlib';

const SS = 2;
/** The shadow map's side, in texels, and how far a point is moved toward
 *  the light (plus a texel) before it is compared, so a surface does not
 *  shade itself (three's shadow bias and normalBias). */
const SHADOW = { size: 2048, bias: 0.0008, normalBias: 0.0015, dark: 0.0 };

export function norm(v) {
    const l = Math.hypot(...v) || 1;
    return v.map((x) => x / l);
}

const sub = (a, b) => a.map((x, i) => x - b[i]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Walk every pixel center of a `W` by `H` grid inside the triangle
 *  `p0 p1 p2` ([x, y, ...] each), calling `at(i, w0, w1, w2)` with the pixel's
 *  index and its barycentric weights. Returns the triangle's signed area
 *  (0 when it covers nothing). */
function walk([p0, p1, p2], W, H, at) {
    const minX = Math.max(0, Math.floor(Math.min(p0[0], p1[0], p2[0])));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(p0[0], p1[0], p2[0])));
    const minY = Math.max(0, Math.floor(Math.min(p0[1], p1[1], p2[1])));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(p0[1], p1[1], p2[1])));
    const area = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p2[0] - p0[0]) * (p1[1] - p0[1]);
    if (Math.abs(area) < 1e-9) return 0;
    for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
            const px = x + 0.5;
            const py = y + 0.5;
            const w0 = ((p1[0] - px) * (p2[1] - py) - (p2[0] - px) * (p1[1] - py)) / area;
            const w1 = ((p2[0] - px) * (p0[1] - py) - (p0[0] - px) * (p2[1] - py)) / area;
            const w2 = 1 - w0 - w1;
            if (w0 < 0 || w1 < 0 || w2 < 0) continue;
            at(y * W + x, w0, w1, w2);
        }
    }
    return area;
}

/** Draw `object` into a `w` by `h` RGB buffer (Uint8Array) through
 *  `camera`, on `bg` (a color, or a function of the screen's x and y),
 *  lit from `light` (a direction toward the sun), with
 *  the sun's shadows unless `shadows` is false. */
/** Mix two corners `t` of the way from `a` to `b`. */
function mixCorner(a, b, t) {
    const lerp3 = (x, y) => x.map((value, i) => value + (y[i] - value) * t);
    return {
        world: lerp3(a.world, b.world), eye: lerp3(a.eye, b.eye), normal: norm(lerp3(a.normal, b.normal)),
        uv: a.uv && b.uv ? [a.uv[0] + (b.uv[0] - a.uv[0]) * t, a.uv[1] + (b.uv[1] - a.uv[1]) * t] : null,
        tint: a.tint && b.tint ? lerp3(a.tint, b.tint) : null
    };
}

/**
 * A triangle of corners (each `{ world, eye, normal, uv }`, `eye` in the
 * camera's frame, looking down -z) cut at the near plane: none, one or two
 * triangles, each wound as the original was.
 */
export function clipNear(corners, near) {
    const inside = (c) => -c.eye[2] >= near;
    if (corners.every(inside)) return [corners];
    if (!corners.some(inside)) return [];
    const kept = [];
    for (let i = 0; i < 3; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % 3];
        if (inside(a)) kept.push(a);
        if (inside(a) !== inside(b)) {
            const da = -a.eye[2] - near;
            const db = -b.eye[2] - near;
            kept.push(mixCorner(a, b, da / (da - db)));
        }
    }
    const out = [];
    for (let i = 1; i + 1 < kept.length; i++) out.push([kept[0], kept[i], kept[i + 1]]);
    return out;
}

/**
 * THE LIGHTS' OWN PATH (2026-12-12, for scripts/nightmare-preview.mjs: a
 * night scene lit by a fire and a flashlight, where the one-sun path above
 * shows nothing true). Asked for by passing `lights`, and with none passed
 * `render` draws exactly as it always has.
 *
 *   lights     a list of `{ type, color, ... }`. `color` is the light's
 *              color times its intensity, linear, as [r, g, b].
 *                'point'  position, cutoff, decay
 *                'spot'   position, direction (the way it shines), cutoff,
 *                         decay, coneCos, penumbraCos, and `shadow: true`
 *                         for it to cast (from a depth map of its own, in
 *                         perspective, `near` meters out)
 *                'sun'    direction (toward the sun)
 *              Any of them may have a `mask(point)`, 0 to 1, for a light that
 *              the page's own shader keeps out of somewhere.
 *              Falloff and cone are three.js's own (getDistanceAttenuation
 *              and getSpotAttenuation), so a still is lit as the page is.
 *   ambient    `{ sky, ground }`, a hemisphere's two colors, linear, each
 *              times its intensity.
 *   fade       `{ near, far, eye, color }`: three.js's fog, a smoothstep by
 *              the distance from `eye`, toward `color` (black by default).
 *              Or `{ at(point) }`, for a fog with rules of its own: it returns
 *              `[share, color]`, how much of what is at a point it has taken
 *              and what it is there, 0 to 255 a channel.
 *   instances  true draws every instance of an InstancedMesh where it
 *              stands, in place of the one un-placed copy drawn otherwise.
 *
 * It also draws a THREE.Points whose points are colored by their vertices,
 * each as a small square added to the frame, and a THREE.LineSegments
 * colored the same way, each a hairline (see below).
 *
 * On this path a material's color is its albedo (taken to linear), a lit
 * surface is `albedo * light / PI` as three's Lambert is, plus the
 * material's own `emissive` (times its `emissiveIntensity`) as three adds
 * it, an unlit one is its own color, the result is encoded to sRGB with no
 * tone mapping, and a material with `visible` off is not drawn.
 *
 * AND A HIGHLIGHT (2026-12-24, for wet skin and wet hair): a
 * MeshStandardMaterial with a `roughness` has three's own added to it (GGX,
 * four hundredths of the light straight on), for no metal and no
 * environment. Every other material is as it was.
 */
const shineOf = (n, toward, look, rough) => {
    const half = norm([toward[0] + look[0], toward[1] + look[1], toward[2] + look[2]]);
    const nl = Math.max(0, dot(n, toward));
    const nv = Math.max(1e-4, dot(n, look));
    const nh = Math.max(0, dot(n, half));
    const a2 = Math.max(0.0525, rough) ** 4;
    const spread = a2 / (Math.PI * (nh * nh * (a2 - 1) + 1) ** 2);
    const seen = 0.5 / (nl * Math.sqrt(a2 + (1 - a2) * nv * nv) + nv * Math.sqrt(a2 + (1 - a2) * nl * nl) + 1e-6);
    const edge = 0.04 + 0.96 * (1 - Math.max(0, dot(look, half))) ** 5;
    return spread * seen * edge;
};
const toLinear = (c) => {
    const v = Math.max(0, Math.min(1, c / 255));
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const toScreen8 = (linear) => {
    const v = Math.max(0, Math.min(1, linear));
    return (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255;
};
const smoothstep = (low, high, x) => {
    const t = Math.max(0, Math.min(1, (x - low) / (high - low)));
    return t * t * (3 - 2 * t);
};
const falloff = (d, cutoff, decay) => {
    let f = 1 / Math.max(d ** decay, 0.01);
    if (cutoff > 0) f *= Math.max(0, Math.min(1, 1 - (d / cutoff) ** 4)) ** 2;
    return f;
};

/** A spotlight's shadow test, from a depth map of its own in perspective:
 *  `(p, n) => true` where the point `p` (with normal `n`) is shaded from it
 *  by one of `tris`. */
function spotShadowOf(L, tris, cutAt) {
    const N = 1024;
    const f = norm(L.direction);
    const up = Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = norm(cross(f, up));
    const v = cross(u, f);
    const near = L.near || 0.2;
    const tanA = Math.tan(Math.acos(Math.max(-1, Math.min(1, L.coneCos)))) * 1.05;
    const inLight = (p) => {
        const q = sub(p, L.position);
        return [dot(q, u), dot(q, v), dot(q, f)];
    };
    const onMap = (c) => [(c[0] / c[2] / tanA * 0.5 + 0.5) * N, (c[1] / c[2] / tanA * 0.5 + 0.5) * N];
    // The nearest surface along each line from the light, kept as one over
    // its depth, which is what runs in a straight line across a triangle.
    const map = new Float32Array(N * N);
    for (const tri of tris) {
        if (tri.alpha < 1 || (tri.unlit && !tri.casts)) continue;
        const corners = tri.world.map((p) => {
            const c = inLight(p);
            return { world: p, eye: [c[0], c[1], -c[2]], normal: [0, 1, 0], uv: null };
        });
        for (const piece of clipNear(corners, near)) {
            const lit = piece.map((c) => [c.eye[0], c.eye[1], -c.eye[2]]);
            const inv = lit.map((c) => 1 / c[2]);
            walk(lit.map(onMap), N, N, (i, w0, w1, w2) => {
                if (cutAt(tri, w0, w1, w2)) return;
                const z = w0 * inv[0] + w1 * inv[1] + w2 * inv[2];
                if (z > map[i]) map[i] = z;
            });
        }
    }
    return (p, n) => {
        const c = inLight([p[0] + n[0] * 0.04, p[1] + n[1] * 0.04, p[2] + n[2] * 0.04]);
        if (c[2] <= near) return false;
        const [mx, my] = onMap(c);
        if (mx < 0 || my < 0 || mx >= N || my >= N) return false;
        const nearest = map[Math.floor(my) * N + Math.floor(mx)];
        if (nearest <= 0) return false;
        // Shaded if something stands clearly nearer the light than this.
        return 1 / nearest < c[2] * 0.985 - 0.05;
    };
}

export function render(object, camera, w, h, {
    bg = [236, 230, 220], light = norm([0.4, 0.8, 0.6]), shadows = true,
    lights = null, ambient = null, fade = null, instances = false
} = {}) {
    const THREE = globalThis.THREE;
    const W = w * SS;
    const H = h * SS;
    const rgb = new Float32Array(W * H * 3);
    // A color, or a function of where on the screen (0 to 1 across, 0 to 1
    // down) giving one: a sky's gradient.
    if (typeof bg === 'function') {
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) rgb.set(bg((x + 0.5) / W, (y + 0.5) / H), (y * W + x) * 3);
    } else for (let i = 0; i < W * H; i++) rgb.set(bg, i * 3);
    const depth = new Float32Array(W * H).fill(Infinity);
    object.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    const view = camera.matrixWorldInverse;
    const proj = camera.projectionMatrix;
    const v = new THREE.Vector3();
    const n3 = new THREE.Matrix3();
    const near = camera.near > 0 ? camera.near : 1e-3;
    const clip = new THREE.Vector3();
    /** A corner in the camera's frame, on the screen: [x, y, depth]. */
    const toScreen = (c) => {
        clip.set(c.eye[0], c.eye[1], c.eye[2]).applyMatrix4(proj);
        return [(clip.x * 0.5 + 0.5) * W, (1 - (clip.y * 0.5 + 0.5)) * H, -c.eye[2]];
    };
    const shown = (o) => {
        for (let p = o; p; p = p.parent) if (!p.visible) return false;
        return true;
    };
    const meshes = [];
    object.traverse((mesh) => {
        if (mesh.isMesh && shown(mesh)) meshes.push(mesh);
    });
    // Opaque first, then the see-through, as three draws them. A mesh with
    // several materials (a brim's top and underside) colors each triangle
    // by its geometry group.
    const first = (m) => (Array.isArray(m.material) ? m.material[0] : m.material);
    const alphaOf = (m) => (first(m).transparent ? first(m).opacity : 1);
    // (And on the lights' path the sky before any of it, as it is ordered.)
    const early = (o) => (lights && o.renderOrder < 0 ? o.renderOrder : 0);
    meshes.sort((a, b) => early(a) - early(b) || (alphaOf(a) < 1) - (alphaOf(b) < 1));
    const rgbOf = (mat) => {
        const col = mat && mat.color ? mat.color.getHex() : 0x888888;
        return [(col >> 16) & 255, (col >> 8) & 255, col & 255];
    };
    /** A sampler of the material's map at (u, v), as [r, g, b, a] factors,
     *  or null when it has none to read. */
    const samplerOf = (mat) => {
        const map = mat && mat.map;
        if (!map || !map.isDataTexture || !map.image || !map.image.data) return null;
        const { data, width, height } = map.image;
        const wrap = (x, mode) => (mode === THREE.RepeatWrapping ? x - Math.floor(x) : Math.min(1, Math.max(0, x)));
        if (lights && mat.transparent) {
            const held = (i, n, mode) => (mode === THREE.RepeatWrapping ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i)));
            return (u, v) => {
                const x = (u + map.offset.x) * width - 0.5;
                const y = (v + map.offset.y) * height - 0.5;
                const [x0, y0] = [Math.floor(x), Math.floor(y)];
                const out = [0, 0, 0, 0];
                for (const [i, j, k] of [[0, 0, (1 - x + x0) * (1 - y + y0)], [1, 0, (x - x0) * (1 - y + y0)], [0, 1, (1 - x + x0) * (y - y0)], [1, 1, (x - x0) * (y - y0)]]) {
                    const o = (held(y0 + j, height, map.wrapT) * width + held(x0 + i, width, map.wrapS)) * 4;
                    for (let ch = 0; ch < 4; ch++) out[ch] += data[o + ch] / 255 * k;
                }
                return out;
            };
        }
        return (u, v) => {
            const i = Math.min(width - 1, Math.floor(wrap(u, map.wrapS) * width));
            const j = Math.min(height - 1, Math.floor(wrap(v, map.wrapT) * height));
            const o = (j * width + i) * 4;
            return [data[o] / 255, data[o + 1] / 255, data[o + 2] / 255, data[o + 3] / 255];
        };
    };
    /** Whether the map's texel at the pixel's (u, v) is cut away by the
     *  material's alphaTest (a tapered hairline's stubble, 2026-10-26), as
     *  three discards it in both the color pass and the shadow pass. */
    const cutAt = (tri, w0, w1, w2, test = tri.alphaTest) => {
        if (!test || !tri.sample) return false;
        const [t0, t1, t2] = tri.uvs;
        return tri.sample(w0 * t0[0] + w1 * t1[0] + w2 * t2[0], w0 * t0[1] + w1 * t1[1] + w2 * t2[1])[3] < test;
    };
    // Every triangle, with its corners in the world, on the screen, and
    // their normals.
    const tris = [];
    const worldAll = [];
    // Each mesh where it stands: once, or once for each instance.
    const placed = [];
    for (const mesh of meshes) {
        if (instances && mesh.isInstancedMesh) {
            for (let i = 0; i < mesh.count; i++) {
                const at = new THREE.Matrix4();
                mesh.getMatrixAt(i, at);
                let own = null;
                if (lights && mesh.instanceColor) own = [0, 1, 2].map((k) => mesh.instanceColor.getComponent(i, k));
                placed.push([mesh, mesh.matrixWorld.clone().multiply(at), own]);
            }
        } else placed.push([mesh, mesh.matrixWorld, null]);
    }
    for (const [mesh, matrixWorld, own] of placed) {
        const pos = mesh.geometry.attributes.position;
        const nrm = mesh.geometry.attributes.normal;
        const uv = mesh.geometry.attributes.uv;
        // (One shape part way to another, as a figure is that is bending down.)
        const part = (mesh.morphTargetInfluences || [])[0] || 0;
        const { position: [toPos] = [], normal: [toNrm] = [] } = part ? mesh.geometry.morphAttributes : {};
        const toward = new THREE.Vector3();
        const painted = lights ? mesh.geometry.attributes.color : null;
        const index = mesh.geometry.index;
        const groups = Array.isArray(mesh.material) ? mesh.geometry.groups : null;
        const materialAt = (t) => {
            if (!groups) return mesh.material;
            const g = groups.find((x) => t >= x.start && t < x.start + x.count);
            return mesh.material[g ? g.materialIndex : 0];
        };
        const alpha = alphaOf(mesh);
        n3.getNormalMatrix(matrixWorld);
        const world = [];
        const eyed = [];
        const normals = [];
        for (let k = 0; k < pos.count; k++) {
            v.fromBufferAttribute(pos, k);
            if (toPos) v.lerp(toward.fromBufferAttribute(toPos, k), part);
            v.applyMatrix4(matrixWorld);
            world.push([v.x, v.y, v.z]);
            worldAll.push(world[k]);
            const c = v.clone().applyMatrix4(view);
            eyed.push([c.x, c.y, c.z]);
            if (nrm) v.fromBufferAttribute(nrm, k);
            if (nrm && toNrm) v.lerp(toward.fromBufferAttribute(toNrm, k), part);
            normals.push(nrm ? norm(v.applyMatrix3(n3).toArray()) : null);
        }
        const count = index ? index.count : pos.count;
        for (let t = 0; t < count; t += 3) {
            const ids = index ? [index.getX(t), index.getX(t + 1), index.getX(t + 2)] : [t, t + 1, t + 2];
            const mat = materialAt(t);
            // On the lights' path a material switched off is not drawn.
            if (lights && mat && mat.visible === false) continue;
            const p = ids.map((i) => world[i]);
            const face = norm(cross(sub(p[1], p[0]), sub(p[2], p[0])));
            const sample = uv ? samplerOf(mat) : null;
            const corners = ids.map((i) => ({
                world: world[i], eye: eyed[i], normal: normals[i] || face, uv: sample ? [uv.getX(i), uv.getY(i)] : null
            }));
            // CLIPPED AT THE NEAR PLANE (2026-11-26, for a camera that
            // leaves the titan's seat): a triangle that crosses it is cut
            // there and drawn as the one or two triangles in front, where it
            // used to be dropped whole, which took the ground away from any
            // camera standing on it.
            // The color in a triangle's corners, and its instance's.
            const inks = Boolean(painted && mat && mat.vertexColors);
            if (inks) corners.forEach((c, i) => { c.tint = [0, 1, 2].map((k) => (own ? own[k] : 1) * painted.getComponent(ids[i], k)); });
            for (const piece of clipNear(corners, near)) {
                tris.push({
                    tint: own, tints: inks ? piece.map((c) => c.tint) : null, add: Boolean(lights && mat && mat.blending === THREE.AdditiveBlending),
                    world: piece.map((c) => c.world), screen: piece.map(toScreen), normals: piece.map((c) => c.normal),
                    color: rgbOf(mat), alpha, unlit: Boolean(mat && mat.isMeshBasicMaterial), casts: mesh.castShadow === true, ghost: Boolean(mat && mat.colorWrite === false), side: mat ? mat.side : THREE.FrontSide, alphaTest: mat && mat.alphaTest ? mat.alphaTest : 0,
                    // What it gives off by itself, linear (the lights' path).
                    glow: mat && mat.emissive && !mat.isMeshBasicMaterial
                        ? [mat.emissive.r, mat.emissive.g, mat.emissive.b].map((c) => c * (mat.emissiveIntensity === undefined ? 1 : mat.emissiveIntensity))
                        : null,
                    shine: mat && mat.isMeshStandardMaterial ? mat.roughness : null,
                    depthWrite: !mat || mat.depthWrite !== false, blend: Boolean(mat && mat.transparent),
                    shadowTest: mesh.customDepthMaterial ? mesh.customDepthMaterial.alphaTest || 0 : null,
                    sample, uvs: sample ? piece.map((c) => c.uv) : null,
                    // For the lights' path: whether the map's colors are
                    // sRGB, and whether the material takes the fade.
                    mapSrgb: Boolean(mat && mat.map && mat.map.colorSpace === THREE.SRGBColorSpace),
                    fades: !mat || mat.fog !== false
                });
            }
        }
    }

    // The sun's shadow map: the depth toward the sun of the nearest opaque
    // surface, over the model's extent, square on to the light.
    let inShadow = () => false;
    // The lights' path casts from its own lights, below.
    if (shadows && tris.length && !lights) {
        const up = Math.abs(light[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
        const u = norm(cross(light, up));
        const vv = cross(u, light);
        const lx = (p) => dot(p, u);
        const ly = (p) => dot(p, vv);
        const ld = (p) => dot(p, light);
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const p of worldAll) {
            x0 = Math.min(x0, lx(p)); x1 = Math.max(x1, lx(p));
            y0 = Math.min(y0, ly(p)); y1 = Math.max(y1, ly(p));
        }
        const N = SHADOW.size;
        const span = Math.max(x1 - x0, y1 - y0) * 1.02 + 1e-6;
        const texel = span / N;
        const toMap = (p) => [((lx(p) - x0) / span) * N + 1, ((ly(p) - y0) / span) * N + 1];
        const map = new Float32Array(N * N).fill(-Infinity);
        for (const tri of tris) {
            // A see-through surface casts no shadow here, unless it casts
            // through a depth material of its own (a tapered hairline,
            // 2026-10-26), which cuts at that material's own alphaTest.
            if (tri.alpha < 1 && tri.shadowTest === null) continue;
            const d = tri.world.map(ld);
            walk(tri.world.map(toMap), N, N, (i, w0, w1, w2) => {
                if (cutAt(tri, w0, w1, w2, tri.shadowTest ?? tri.alphaTest)) return;
                const z = w0 * d[0] + w1 * d[1] + w2 * d[2];
                if (z > map[i]) map[i] = z;
            });
        }
        inShadow = (p, n) => {
            const q = [p[0] + n[0] * SHADOW.normalBias, p[1] + n[1] * SHADOW.normalBias, p[2] + n[2] * SHADOW.normalBias];
            const [mx, my] = toMap(q);
            const i = Math.min(N - 1, Math.max(0, Math.floor(my))) * N + Math.min(N - 1, Math.max(0, Math.floor(mx)));
            return ld(q) + SHADOW.bias + texel < map[i];
        };
    }

    // The lights' path: each casting spotlight's own depth map, and what a
    // pixel of a triangle comes to under all of them.
    const cast = new Map();
    if (lights && shadows) {
        for (const L of lights) if (L.type === 'spot' && L.shadow && tris.length) cast.set(L, spotShadowOf(L, tris, cutAt));
    }
    const fadeTo = fade && fade.color ? fade.color : [0, 0, 0];
    /** The pixel's color, 0 to 255 a channel, on the lights' path. */
    const litPixel = (tri, p, n, factor, tint = tri.tint) => {
        const base = tri.color.map((c, ch) => toLinear(c) * (tint ? tint[ch] : 1));
        const albedo = factor
            ? base.map((c, ch) => c * (tri.mapSrgb ? toLinear(factor[ch] * 255) : factor[ch]))
            : base;
        let out;
        if (tri.unlit) out = albedo.map(toScreen8);
        else {
            const e = [0, 0, 0];
            const wet = [0, 0, 0];
            const from = camera.matrixWorld.elements;
            const look = tri.shine === null ? null : norm([from[12] - p[0], from[13] - p[1], from[14] - p[2]]);
            if (ambient) {
                const k = 0.5 + 0.5 * n[1];
                for (let ch = 0; ch < 3; ch++) e[ch] += ambient.ground[ch] + (ambient.sky[ch] - ambient.ground[ch]) * k;
            }
            for (const L of lights) {
                let toward = L.direction;
                let reach = 1;
                if (L.type !== 'sun') {
                    const q = sub(L.position, p);
                    const d = Math.hypot(q[0], q[1], q[2]) || 1e-6;
                    toward = [q[0] / d, q[1] / d, q[2] / d];
                    reach = falloff(d, L.cutoff || 0, L.decay === undefined ? 2 : L.decay);
                    if (L.type === 'spot') reach *= smoothstep(L.coneCos, L.penumbraCos, -dot(toward, norm(L.direction)));
                }
                if (reach <= 0) continue;
                const facing = Math.max(0, dot(n, toward));
                if (facing <= 0) continue;
                const shaded = cast.get(L);
                // (`through` is what a shadow lets by: three's `shadow.intensity`.)
                if (shaded && shaded(p, n)) reach *= L.through || 0;
                if (reach > 0 && L.mask) reach *= L.mask(p);
                if (reach <= 0) continue;
                const sheen = look ? shineOf(n, toward, look, tri.shine) : 0;
                for (let ch = 0; ch < 3; ch++) {
                    e[ch] += L.color[ch] * reach * facing;
                    wet[ch] += L.color[ch] * reach * facing * sheen;
                }
            }
            out = albedo.map((c, ch) => toScreen8(c * e[ch] / Math.PI + wet[ch] + (tri.glow ? tri.glow[ch] : 0)));
        }
        if (fade && fade.at && tri.fades) {
            const [k, to] = fade.at(p);
            out = out.map((c, ch) => (tri.add ? c * (1 - k) : c + (to[ch] - c) * k));
        } else if (fade && tri.fades) {
            const k = 1 - smoothstep(fade.near, fade.far, Math.hypot(p[0] - fade.eye[0], p[1] - fade.eye[1], p[2] - fade.eye[2]));
            out = out.map((c, ch) => fadeTo[ch] + (c - fadeTo[ch]) * k);
        }
        return out;
    };

    if (lights) drawPoints((cloud) => cloud.renderOrder < 0);
    // Draw. A triangle's facing on the screen: three draws a front face
    // counter-clockwise with y up, which is clockwise here with y down, so a
    // negative area faces the camera.
    for (const tri of tris) {
        // (There for its shadow alone.)
        if (tri.ghost) continue;
        const [s0, s1, s2] = tri.screen;
        if (s0[2] <= 0 || s1[2] <= 0 || s2[2] <= 0) continue;
        const area = (s1[0] - s0[0]) * (s2[1] - s0[1]) - (s2[0] - s0[0]) * (s1[1] - s0[1]);
        const front = area < 0;
        if (tri.side === THREE.FrontSide && !front) continue;
        if (tri.side === THREE.BackSide && front) continue;
        const flip = front ? 1 : -1;
        const [n0, n1, n2] = tri.normals;
        const [p0, p1, p2] = tri.world;
        walk(tri.screen, W, H, (i, w0, w1, w2) => {
            // (How deep it is, in perspective: taken straight across the screen,
            // a long triangle near the eye was in front of what it was behind.)
            const z = lights ? 1 / (w0 / s0[2] + w1 / s1[2] + w2 / s2[2]) : w0 * s0[2] + w1 * s1[2] + w2 * s2[2];
            if (z >= depth[i] || cutAt(tri, w0, w1, w2)) return;
            const n = norm([
                flip * (w0 * n0[0] + w1 * n1[0] + w2 * n2[0]),
                flip * (w0 * n0[1] + w1 * n1[1] + w2 * n2[1]),
                flip * (w0 * n0[2] + w1 * n1[2] + w2 * n2[2])
            ]);
            const p = [w0 * p0[0] + w1 * p1[0] + w2 * p2[0], w0 * p0[1] + w1 * p1[1] + w2 * p2[1], w0 * p0[2] + w1 * p1[2] + w2 * p2[2]];
            if (lights) {
                // WHERE THE PIXEL IS IN THE WORLD, IN PERSPECTIVE. Weights
                // taken on the screen are not weights in the world: across
                // a triangle that runs from the eye's feet to far away (the
                // ground) they put every pixel much too far off, and a
                // light that falls with distance then lights none of it.
                // Dividing each by its corner's depth puts it right.
                const a0 = w0 / s0[2];
                const a1 = w1 / s1[2];
                const a2 = w2 / s2[2];
                const sum = a0 + a1 + a2;
                const c0 = a0 / sum;
                const c1 = a1 / sum;
                const c2 = a2 / sum;
                const at = [c0 * p0[0] + c1 * p1[0] + c2 * p2[0], c0 * p0[1] + c1 * p1[1] + c2 * p2[1], c0 * p0[2] + c1 * p1[2] + c2 * p2[2]];
                const facing = norm([
                    flip * (c0 * n0[0] + c1 * n1[0] + c2 * n2[0]),
                    flip * (c0 * n0[1] + c1 * n1[1] + c2 * n2[1]),
                    flip * (c0 * n0[2] + c1 * n1[2] + c2 * n2[2])
                ]);
                let factor = null;
                let seen = tri.alpha;
                if (tri.sample) {
                    const [t0, t1, t2] = tri.uvs;
                    factor = tri.sample(c0 * t0[0] + c1 * t1[0] + c2 * t2[0], c0 * t0[1] + c1 * t1[1] + c2 * t2[1]);
                    if (tri.blend) seen *= factor[3];
                }
                const [t0, t1, t2] = tri.tints || [];
                const tint = tri.tints ? [0, 1, 2].map((ch) => c0 * t0[ch] + c1 * t1[ch] + c2 * t2[ch]) : tri.tint;
                const drawn = litPixel(tri, at, facing, factor, tint);
                // (By its material alone, as three has it: a glow over the
                // moon was hidden behind the moon it was drawn on.)
                if (tri.depthWrite) depth[i] = z;
                for (let ch = 0; ch < 3; ch++) {
                    if (tri.add) rgb[i * 3 + ch] += drawn[ch] * seen;
                    else rgb[i * 3 + ch] = seen >= 1 ? drawn[ch] : rgb[i * 3 + ch] * (1 - seen) + drawn[ch] * seen;
                }
                return;
            }
            const sun = Math.max(0, dot(n, light)) * (inShadow(p, n) ? SHADOW.dark : 1);
            // (An unlit material, three's MeshBasicMaterial, is its own color.)
            const lit = tri.unlit ? 1 : 0.45 + 0.55 * sun;
            let color = tri.color;
            let alpha = tri.alpha;
            if (tri.sample) {
                const [t0, t1, t2] = tri.uvs;
                const f = tri.sample(w0 * t0[0] + w1 * t1[0] + w2 * t2[0], w0 * t0[1] + w1 * t1[1] + w2 * t2[1]);
                color = [tri.color[0] * f[0], tri.color[1] * f[1], tri.color[2] * f[2]];
                // A blended material's map fades it by its alpha too (a
                // tapered hairline, 2026-10-26), at any opacity.
                if (tri.blend) alpha *= f[3];
            }
            // A see-through surface writes depth as three does unless its
            // material says not to, so its own inside never shows through.
            if (alpha >= 1 || tri.depthWrite) depth[i] = z;
            if (alpha >= 1) {
                for (let ch = 0; ch < 3; ch++) rgb[i * 3 + ch] = color[ch] * lit;
            } else {
                for (let ch = 0; ch < 3; ch++) rgb[i * 3 + ch] = rgb[i * 3 + ch] * (1 - alpha) + color[ch] * lit * alpha;
            }
        });
    }
    // POINTS, on the lights' path only (2026-12-12, for the campfire's dust
    // and moths): each point of a THREE.Points colored by its vertices is a
    // small square, its side the material's size seen from that far, ADDED
    // to what is behind it (three blends an additive point into the frame
    // as it is encoded, which is what this buffer holds), tested against
    // the depth already drawn and writing none. A point the page would
    // draw smaller than a pixel is drawn as one pixel, dimmer by its share.
    function drawPoints(which) {
        const tall = H / (2 * Math.tan((camera.fov * Math.PI / 180) / 2));
        const at = new THREE.Vector3();
        object.traverse((cloud) => {
            if (!cloud.isPoints || !shown(cloud) || !cloud.material.vertexColors || !which(cloud)) return;
            const pos = cloud.geometry.attributes.position;
            const col = cloud.geometry.attributes.color;
            for (let k = 0; k < pos.count; k++) {
                const glow = [col.getX(k), col.getY(k), col.getZ(k)];
                if (glow[0] + glow[1] + glow[2] <= 0) continue;
                at.fromBufferAttribute(pos, k).applyMatrix4(cloud.matrixWorld);
                const world = [at.x, at.y, at.z];
                at.applyMatrix4(view);
                const deep = -at.z;
                if (deep <= near) continue;
                const [sx, sy] = toScreen({ eye: [at.x, at.y, at.z] });
                const side = cloud.material.sizeAttenuation === false ? cloud.material.size * SS : cloud.material.size * tall / deep;
                const share = Math.min(1, side * side);
                const half = Math.max(0.5, side / 2);
                let k2 = share;
                if (fade && cloud.material.fog !== false) {
                    k2 *= 1 - (fade.at ? fade.at(world)[0] : smoothstep(fade.near, fade.far, Math.hypot(world[0] - fade.eye[0], world[1] - fade.eye[1], world[2] - fade.eye[2])));
                }
                for (let py = Math.floor(sy - half); py <= Math.floor(sy + half - 1e-6); py++) {
                    for (let px = Math.floor(sx - half); px <= Math.floor(sx + half - 1e-6); px++) {
                        if (px < 0 || py < 0 || px >= W || py >= H) continue;
                        const i = py * W + px;
                        if (deep >= depth[i]) continue;
                        for (let ch = 0; ch < 3; ch++) rgb[i * 3 + ch] += toScreen8(glow[ch]) * k2;
                    }
                }
            }
        });
    }

    if (lights) drawPoints((cloud) => !(cloud.renderOrder < 0));

    // LINES, the same way (2026-12-16, for the campfire's rain): each pair of
    // vertices a line one page pixel wide, which is what WebGL draws, ADDED
    // to the frame, its color run from one end to the other.
    if (lights) {
        const ends = [new THREE.Vector3(), new THREE.Vector3()];
        object.traverse((lines) => {
            if (!lines.isLineSegments || !shown(lines) || !lines.material.vertexColors) return;
            const pos = lines.geometry.attributes.position;
            const col = lines.geometry.attributes.color;
            const { start, count } = lines.geometry.drawRange;
            for (let k = start; k + 1 < Math.min(pos.count, start + count); k += 2) {
                ends.forEach((end, e) => end.fromBufferAttribute(pos, k + e).applyMatrix4(lines.matrixWorld).applyMatrix4(view));
                if (-ends[0].z <= near || -ends[1].z <= near) continue;
                const [ax, ay] = toScreen({ eye: ends[0].toArray() });
                const [bx, by] = toScreen({ eye: ends[1].toArray() });
                const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));
                for (let n = 0; n <= steps; n++) {
                    const t = n / steps;
                    const deep = -(ends[0].z + (ends[1].z - ends[0].z) * t);
                    for (let wide = 0; wide < SS; wide++) {
                        const px = Math.floor(ax + (bx - ax) * t) + wide;
                        const py = Math.floor(ay + (by - ay) * t);
                        if (px < 0 || py < 0 || px >= W || py >= H) continue;
                        const i = py * W + px;
                        if (deep >= depth[i]) continue;
                        for (let ch = 0; ch < 3; ch++) {
                            const from = col.getComponent(k, ch);
                            rgb[i * 3 + ch] += toScreen8(from + (col.getComponent(k + 1, ch) - from) * t);
                        }
                    }
                }
            }
        });
    }

    const out = new Uint8Array(w * h * 3);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            for (let ch = 0; ch < 3; ch++) {
                let s = 0;
                for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) s += rgb[((y * SS + dy) * W + x * SS + dx) * 3 + ch];
                out[(y * w + x) * 3 + ch] = Math.min(255, s / (SS * SS));
            }
        }
    }
    return out;
}

/** Copy a `w` by `h` cell into a sheet `sheetW` wide, at column `col`, row
 *  `row` (in cells). */
export function place(sheet, sheetW, cell, w, h, col, row) {
    for (let y = 0; y < h; y++) {
        const from = y * w * 3;
        sheet.set(cell.subarray(from, from + w * 3), ((row * h + y) * sheetW + col * w) * 3);
    }
}

const CRC = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});
function crc32(buf) {
    let c = 0xFFFFFFFF;
    for (const b of buf) c = CRC[(c ^ b) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
}

/** An RGB buffer as PNG bytes. */
export function png(width, height, rgb) {
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr.set([8, 2, 0, 0, 0], 8);
    const raw = Buffer.alloc((width * 3 + 1) * height);
    for (let y = 0; y < height; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * width * 3, width * 3).copy(raw, y * (width * 3 + 1) + 1);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
