// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * effects.js - what the gun's fire looks like, and the small marks the
 * rules leave: tracers, a spark where a round lands, dust under a foot, the
 * sparks of a repair. The air strike draws itself (airstrike.js) out of the
 * pool made here. The spectacle is T7.
 *
 * A TRACER IS A RIBBON AND A DOT, NOT A LINE. A line is one pixel wide on
 * nearly every device and cannot carry a headline feature. Each tracer is
 * three instances of one soft-edged square: a wide dim halo and a narrow
 * bright core, both stretched along the flight and turned to face the eye,
 * and a round glow at the head.
 *
 * THE DOT IS NOT DECORATION. From behind a gun a round flies almost straight
 * down the line of sight, so its ribbon is seen nearly end on: thirty
 * meters of streak cover about one pixel of screen once it is a hundred
 * meters out. The streak is what the eye sees leaving the muzzle and
 * whenever the gun is swept, and the dot is what it follows into the
 * distance. Without it the stream vanishes a few meters from the barrel.
 *
 * ONE DRAW CALL for all of them, and nothing is allocated after the pool is
 * built. The soft edge is a small texture drawn here in code.
 *
 * IT FADES TO BLACK, NOT TO FOG. The material is additive, so scene fog
 * would add the fog's own color to the frame and turn a distant tracer into
 * a bright smear of haze (stage.js, fact 4). Fog is off on the material and
 * each instance is dimmed by the fog's own curve instead, which is why the
 * material carries `userData.selfFog`.
 */

import { visibility } from './field.min.js';

/** How wide a tracer's core is drawn at `distance` meters from the eye: its
 *  real width, or a floor of so much angle, whichever is larger, so that it
 *  is still a mark on the screen at four hundred meters. */
export function tracerWidth(distance, tracers) {
    return Math.max(tracers.width, tracers.minAngle * distance);
}

/**
 * The 16 numbers (column-major, as THREE.Matrix4.fromArray reads them) that
 * lay a unit square from `tail` to `head`, `width` across, facing `eye`.
 * Each point is `[x, y, z]`. Returns null when the two ends are the same
 * point or the ribbon is seen exactly end on, which has no facing.
 */
export function ribbonMatrix(head, tail, eye, width) {
    const ax = head[0] - tail[0];
    const ay = head[1] - tail[1];
    const az = head[2] - tail[2];
    const length = Math.hypot(ax, ay, az);
    if (!(length > 1e-6)) return null;
    const cx = (head[0] + tail[0]) / 2;
    const cy = (head[1] + tail[1]) / 2;
    const cz = (head[2] + tail[2]) / 2;
    const ex = eye[0] - cx;
    const ey = eye[1] - cy;
    const ez = eye[2] - cz;
    // Across: square to the flight and to the line of sight.
    let sx = ay * ez - az * ey;
    let sy = az * ex - ax * ez;
    let sz = ax * ey - ay * ex;
    const side = Math.hypot(sx, sy, sz);
    if (!(side > 1e-9)) return null;
    sx /= side; sy /= side; sz /= side;
    const ux = ax / length;
    const uy = ay / length;
    const uz = az / length;
    // The face's normal, toward the eye.
    const nx = sy * uz - sz * uy;
    const ny = sz * ux - sx * uz;
    const nz = sx * uy - sy * ux;
    return [
        sx * width, sy * width, sz * width, 0,
        ax, ay, az, 0,
        nx, ny, nz, 0,
        cx, cy, cz, 1
    ];
}

/**
 * The 16 numbers that stand a unit square at `point`, `size` across, square
 * on to `eye` and upright. Null when the eye is at the point, or directly
 * above or below it.
 */
export function billboardMatrix(point, eye, size) {
    let fx = eye[0] - point[0];
    let fy = eye[1] - point[1];
    let fz = eye[2] - point[2];
    const far = Math.hypot(fx, fy, fz);
    if (!(far > 1e-6)) return null;
    fx /= far; fy /= far; fz /= far;
    // Right is world up crossed with the facing.
    let rx = fz;
    let rz = -fx;
    const flat = Math.hypot(rx, rz);
    if (!(flat > 1e-9)) return null;
    rx /= flat; rz /= flat;
    // Up is the facing crossed with right.
    const ux = fy * rz;
    const uy = fz * rx - fx * rz;
    const uz = -fy * rx;
    return [
        rx * size, 0, rz * size, 0,
        ux * size, uy * size, uz * size, 0,
        fx, fy, fz, 0,
        point[0], point[1], point[2], 1
    ];
}

/**
 * Where a tracer `age` seconds old has got to: how far its head and its tail
 * are from the muzzle, and whether it is spent.
 */
export function tracerSpan(age, tracers, reach = tracers.reach) {
    const head = Math.min(tracers.speed * age, reach);
    const tail = Math.max(0, tracers.speed * age - tracers.length);
    return { head, tail, spent: tail >= reach };
}

/**
 * The brightness of the soft square at a point `u`, `v` across it, each from
 * 0 to 1: full in the middle, nothing by the edge.
 */
export function glowAt(u, v) {
    const r = Math.min(1, Math.hypot(u - 0.5, v - 0.5) * 2);
    const k = 1 - r;
    return k * k * (3 - 2 * k);
}

/** The soft square as a small texture, drawn in code. */
export function glowTexture(side = 32) {
    const data = new Uint8Array(side * side * 4);
    for (let y = 0; y < side; y++) {
        for (let x = 0; x < side; x++) {
            const level = Math.round(255 * glowAt((x + 0.5) / side, (y + 0.5) / side));
            const at = (y * side + x) * 4;
            data[at] = data[at + 1] = data[at + 2] = level;
            data[at + 3] = 255;
        }
    }
    const texture = new THREE.DataTexture(data, side, side);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
}

/** How many instances a tracer takes: the halo, the core, and the dot. */
export const PER_TRACER = 3;

/**
 * The tracer pool, added to `scene`. `fire(origin, direction, distance)`
 * starts one (both are objects with x, y, z, and the direction is a unit
 * vector). It flies `distance` meters, to where its round lands, and is
 * gone. `update(delta, eye)` moves them all.
 */
export function createTracers(scene, config) {
    const cfg = config.tracers;
    const fog = config.fog;
    const size = cfg.pool;

    const material = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    material.userData.selfFog = true;
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, size * PER_TRACER);
    mesh.name = 'tracers';
    mesh.frustumCulled = false;
    // After the opaque world and the sky, like any glow.
    mesh.renderOrder = 1001;

    const matrix = new THREE.Matrix4();
    const tint = new THREE.Color();
    const core = new THREE.Color(cfg.core);
    const glow = new THREE.Color(cfg.glow);
    const pool = [];
    let next = 0;

    /** Shrink an instance to a point, so nothing of it is drawn. */
    function hide(index) {
        matrix.makeScale(0, 0, 0);
        mesh.setMatrixAt(index, matrix);
    }

    function hideTracer(i) {
        for (let k = 0; k < PER_TRACER; k++) hide(i * PER_TRACER + k);
    }

    function show(index, numbers, color, strength) {
        if (!numbers) {
            hide(index);
            return;
        }
        matrix.fromArray(numbers);
        mesh.setMatrixAt(index, matrix);
        tint.copy(color).multiplyScalar(strength);
        mesh.setColorAt(index, tint);
    }

    for (let i = 0; i < size; i++) {
        pool.push({ active: false, age: 0, reach: cfg.reach, ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: -1 });
        hideTracer(i);
        // Every instance has a color from the start. The first one set is
        // what switches instance colors on in the shader, and that must not
        // happen on the frame of the first shot.
        for (let k = 0; k < PER_TRACER; k++) mesh.setColorAt(i * PER_TRACER + k, tint.setRGB(0, 0, 0));
    }
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);

    /** Start a tracer. The oldest is reused when the pool is full, which a
     *  pool sized for the cadence never is. */
    function fire(origin, direction, distance = cfg.reach) {
        const t = pool[next];
        next = (next + 1) % size;
        t.active = true;
        t.age = 0;
        // It flies as far as its round does, and no further than a tracer
        // is ever followed.
        t.reach = Math.max(1, Math.min(cfg.reach, distance));
        t.ox = origin.x; t.oy = origin.y; t.oz = origin.z;
        t.dx = direction.x; t.dy = direction.y; t.dz = direction.z;
    }

    function update(delta, eye) {
        const at = [eye.x, eye.y, eye.z];
        for (let i = 0; i < size; i++) {
            const t = pool[i];
            if (!t.active) continue;
            t.age += delta;
            const span = tracerSpan(t.age, cfg, t.reach);
            if (span.spent) {
                t.active = false;
                hideTracer(i);
                continue;
            }
            const head = [t.ox + t.dx * span.head, t.oy + t.dy * span.head, t.oz + t.dz * span.head];
            const tail = [t.ox + t.dx * span.tail, t.oy + t.dy * span.tail, t.oz + t.dz * span.tail];
            const far = Math.hypot(head[0] - at[0], head[1] - at[1], head[2] - at[2]);
            const width = tracerWidth(far, cfg);
            const seen = visibility(far, fog);
            const first = i * PER_TRACER;
            show(first, ribbonMatrix(head, tail, at, width * cfg.halo), glow, seen);
            show(first + 1, ribbonMatrix(head, tail, at, width), core, seen);
            show(first + 2, billboardMatrix(head, at, width * cfg.dot), core, seen);
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    /** How many tracers are in flight. */
    function active() {
        return pool.filter((t) => t.active).length;
    }

    return { mesh, material, fire, update, active, size };
}

// ---- Bursts: a spark where a round lands, dust where a foot comes down --------

/**
 * How a burst `age` seconds old is drawn: `{ size, strength, lift }`, or
 * null when its life is over. It swells quickly and thins as it goes, so it
 * reads as a puff and not as a disc switched on and off.
 *
 * Two things a kind may ask for (the air strike's do). `rise` is meters a
 * second it climbs, and `lift` is how far that has carried it. `swell` is
 * the share of its life it takes to reach full brightness: a blast with a
 * swell comes up over a moment instead of switching on, which is the
 * difference between an explosion and a flash (PRD 16.5).
 */
export function burstAt(age, spec) {
    const u = age / spec.life;
    if (!(u >= 0) || u >= 1) return null;
    const grown = 1 - (1 - u) * (1 - u);
    const risen = spec.swell > 0 ? Math.min(1, u / spec.swell) : 1;
    return {
        size: spec.size * (0.3 + 0.7 * grown),
        strength: (1 - u) * (1 - u) * risen,
        lift: (spec.rise || 0) * age
    };
}

/**
 * The burst pool: one instanced mesh of soft squares that face the camera.
 * `burst(point, kind)` starts one, `kind` naming an entry of the config's
 * `bursts` (a spark, a weak-point spark, a puff of dust, a footfall, a
 * blast). `update(delta, eye)` grows and fades them all.
 *
 * ADDITIVE, LIKE THE TRACERS, and for the same reason it fades to black and
 * looks after its own fog. Dust here is light caught in dust, which at dusk
 * is what dust mostly is. Dust that hides what is behind it is T7.
 *
 * THESE ARE PLAIN MARKS (TASKS T2): enough to see where a round went and
 * that it counted. The spectacle is T7.
 *
 * ANOTHER POOL CAN BE MADE WITH ITS OWN KINDS (`kinds`, `size`, `name`). The
 * air strike has two, so a strike's smoke never takes a slot from the gun's
 * sparks and the gun's pool stays sized for the gun.
 *
 * A `dark` POOL TAKES LIGHT AWAY INSTEAD OF ADDING IT: each square darkens
 * what is behind it by its color (three's subtractive blending, which in
 * this release must be told its colors are premultiplied, or it draws
 * nothing and logs an error). That is smoke and dust seen against a pale
 * sky, where added light hardly shows. A kind's `color` is then the share of
 * red, green and blue it removes. It fades to nothing the same way an
 * additive one does, by its color going to black, so it looks after its own
 * fog in the same way and carries the same flag.
 */
export function createBursts(scene, config, {
    kinds = config.bursts, size = kinds.sparks + kinds.dust, name = 'bursts', dark = false
} = {}) {
    const fog = config.fog;

    const material = new THREE.MeshBasicMaterial({
        color: 0xffffff, map: glowTexture(), transparent: true,
        blending: dark ? THREE.SubtractiveBlending : THREE.AdditiveBlending, premultipliedAlpha: dark,
        depthWrite: false, side: THREE.DoubleSide, fog: false
    });
    material.userData.selfFog = true;
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, size);
    mesh.name = name;
    mesh.frustumCulled = false;
    // Smoke first, and fire over it.
    mesh.renderOrder = dark ? 999 : 1000;

    const matrix = new THREE.Matrix4();
    const tint = new THREE.Color();
    const colors = {};
    for (const [name, spec] of Object.entries(kinds)) {
        if (spec && typeof spec === 'object') colors[name] = new THREE.Color(spec.color);
    }
    // What a kind nobody defined is drawn as: a plain spark, where there is one.
    const plain = colors.spark ? 'spark' : Object.keys(colors)[0];
    const pool = [];
    const lifted = [0, 0, 0];
    let next = 0;

    const hide = (index) => {
        matrix.makeScale(0, 0, 0);
        mesh.setMatrixAt(index, matrix);
    };
    for (let i = 0; i < size; i++) {
        pool.push({ active: false, age: 0, kind: plain, at: [0, 0, 0] });
        hide(i);
        // A color from the start, so the first burst does not recompile.
        mesh.setColorAt(i, tint.setRGB(0, 0, 0));
    }
    mesh.instanceMatrix.needsUpdate = true;
    scene.add(mesh);

    /** Start a burst at `[x, y, z]`. An unknown kind is a plain spark. */
    function burst(point, kind = 'spark') {
        const b = pool[next];
        next = (next + 1) % size;
        b.active = true;
        b.age = 0;
        b.kind = colors[kind] ? kind : plain;
        b.at = [point[0], point[1], point[2]];
    }

    function update(delta, eye) {
        const from = [eye.x, eye.y, eye.z];
        for (let i = 0; i < size; i++) {
            const b = pool[i];
            if (!b.active) continue;
            b.age += delta;
            const drawn = burstAt(b.age, kinds[b.kind]);
            if (drawn) {
                lifted[0] = b.at[0];
                lifted[1] = b.at[1] + drawn.lift;
                lifted[2] = b.at[2];
            }
            const numbers = drawn ? billboardMatrix(lifted, from, drawn.size) : null;
            if (!numbers) {
                b.active = false;
                hide(i);
                continue;
            }
            const far = Math.hypot(lifted[0] - from[0], lifted[1] - from[1], lifted[2] - from[2]);
            matrix.fromArray(numbers);
            mesh.setMatrixAt(i, matrix);
            tint.copy(colors[b.kind]).multiplyScalar(drawn.strength * visibility(far, fog));
            mesh.setColorAt(i, tint);
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    /** Put every burst out, for a new run. */
    function clear() {
        for (let i = 0; i < size; i++) {
            pool[i].active = false;
            hide(i);
        }
        mesh.instanceMatrix.needsUpdate = true;
    }

    return { mesh, material, burst, update, clear, active: () => pool.filter((b) => b.active).length, size };
}

// ---- The repair: sparks of welding along the parapet -----------------------------

/**
 * Where the `index`th spark of a repair shows: on top of the parapet's front
 * wall, within `repairView.half` meters of the gun. Each is a golden-ratio
 * step along the wall from the last, so two that follow each other in time
 * are never side by side, and the same repair looks the same every time.
 */
export function weldSpot(index, config) {
    const wall = config.world.parapet;
    const look = config.repairView;
    const share = (index * 0.6180339887498949) % 1;
    return [(share * 2 - 1) * look.half, config.world.ridge.top + wall.height + look.above, wall.front];
}

/** How many sparks a repair has shown `seconds` after it began: one at
 *  once, and `perSecond` after that. */
export function weldCount(seconds, look) {
    return seconds >= 0 ? Math.floor(seconds * look.perSecond + 1e-9) + 1 : 0;
}

/**
 * The repair, shown in the world (PRD 10.3.1): `sync(repairing, time)` once
 * a frame, with whether the rules have a repair under way and the rules'
 * own clock. It lights the sparks that are due into `bursts` and returns how
 * many. Driven by the rules' clock, so a pause holds it.
 */
export function createWelder(bursts, config) {
    let since = null;
    let shown = 0;
    function reset() {
        since = null;
        shown = 0;
    }
    function sync(repairing, time) {
        if (!repairing) {
            reset();
            return 0;
        }
        if (since === null) since = time;
        const due = weldCount(time - since, config.repairView);
        let lit = 0;
        for (; shown < due; shown++, lit++) bursts.burst(weldSpot(shown, config), 'weld');
        return lit;
    }
    return { sync, reset };
}

// ---- Stand-ins for what T4 draws properly ------------------------------------------

/**
 * Plain shapes for two things the rules already do and T4 will draw
 * properly: a weapon icon hanging in the air, and a rocket in flight. They
 * are here so a whole run can be played now: an icon that could be shot but
 * not seen would be a rule the visitor cannot play. (The air strike's marker
 * was a third until T3. It is airstrike.js now.)
 *
 * `sync({ icons, rockets }, delta)` shows what there is this frame.
 */
export function createStandIns(scene, config) {
    const look = config.standIns;
    const group = new THREE.Group();
    group.name = 'stand-ins';

    const iconMaterial = new THREE.MeshBasicMaterial({ color: look.icon.color });
    const icons = [];
    for (let i = 0; i < 2; i++) {
        const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(config.pickups.size / 2), iconMaterial);
        mesh.name = 'icon';
        mesh.visible = false;
        group.add(mesh);
        icons.push(mesh);
    }

    const rocketMaterial = new THREE.MeshBasicMaterial({ color: look.rocket.color });
    const rockets = [];
    for (let i = 0; i < config.weapons.rockets.shots; i++) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(look.rocket.width, look.rocket.width, look.rocket.length), rocketMaterial);
        mesh.name = 'rocket';
        mesh.visible = false;
        group.add(mesh);
        rockets.push(mesh);
    }
    scene.add(group);
    let turn = 0;

    function sync(now, delta = 0) {
        turn += delta * 1.6;
        icons.forEach((mesh, i) => {
            const icon = now.icons[i];
            mesh.visible = Boolean(icon);
            if (!icon) return;
            mesh.position.set(icon.point[0], icon.point[1], icon.point[2]);
            mesh.rotation.y = turn;
        });
        rockets.forEach((mesh, i) => {
            const rocket = now.rockets[i];
            mesh.visible = Boolean(rocket);
            if (!rocket) return;
            mesh.position.set(rocket.pos[0], rocket.pos[1], rocket.pos[2]);
            mesh.lookAt(rocket.pos[0] + rocket.dir[0], rocket.pos[1] + rocket.dir[1], rocket.pos[2] + rocket.dir[2]);
        });
    }

    return { group, icons, rockets, sync };
}
