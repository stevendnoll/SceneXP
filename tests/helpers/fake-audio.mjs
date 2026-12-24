// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * A recording AudioContext, for the titan's sound (tests/titan-audio and
 * tests/titan-main).
 *
 * It models no audio at all. It records the graph: every node made, what
 * it was connected to, every value assigned and every automation call made
 * on every parameter, which sources were started and stopped and when, and
 * whether the context was resumed, suspended or closed. A test then reads
 * the graph the code built and works out from it what a browser would play.
 *
 * A PARAMETER REMEMBERS WHETHER IT WAS EVER SET (`assigned`), so a test can
 * hold that a filter's Q was chosen and not left to the browser's default.
 *
 * A STEREO PANNER IS `panner` AND A PLACED ONE IS `panner3d`, so a test can
 * tell left-and-right from a place in the world.
 */

/** A recording AudioParam, starting at `initial`. */
function param(initial = 0) {
    let value = initial;
    return {
        assigned: false,
        // Every value assigned to it, in order (not automation).
        values: [],
        calls: [],
        get value() { return value; },
        set value(v) { value = v; this.assigned = true; this.values.push(v); },
        setValueAtTime(v, t) { value = v; this.calls.push(['set', v, t]); return this; },
        linearRampToValueAtTime(v, t) { value = v; this.calls.push(['linear', v, t]); return this; },
        exponentialRampToValueAtTime(v, t) { value = v; this.calls.push(['exp', v, t]); return this; },
        setTargetAtTime(v, t, c) { value = v; this.calls.push(['target', v, t, c]); return this; },
        cancelScheduledValues(t) { this.calls.push(['cancel', t]); return this; }
    };
}

/**
 * Install a fake AudioContext class on `win` (the window stub) and return
 * the record: `{ contexts, nodes, buffers, resumed, suspended, closed,
 * Ctx }`. `throws` makes the constructor refuse, as a browser may.
 */
export function installFakeAudio(win, { throws = false } = {}) {
    const record = { contexts: [], nodes: [], buffers: [], resumed: 0, suspended: 0, closed: 0 };

    class FakeAudioContext {
        constructor() {
            if (throws) throw new Error('refused');
            record.contexts.push(this);
            this.currentTime = 10;
            this.sampleRate = 48000;
            this.destination = { kind: 'destination', to: [] };
            this.state = 'suspended';
            // The listener, facing down -z with +y up until turned.
            this.listener = {
                positionX: param(0), positionY: param(0), positionZ: param(0),
                forwardX: param(0), forwardY: param(0), forwardZ: param(-1),
                upX: param(0), upY: param(1), upZ: param(0)
            };
        }

        node(kind, extra = {}) {
            const n = {
                kind, to: [], disconnected: false, listeners: {}, ctx: this, ...extra,
                connect(target) { this.to.push(target); return target; },
                disconnect() { this.disconnected = true; },
                addEventListener(type, fn) { this.listeners[type] = fn; }
            };
            record.nodes.push(n);
            return n;
        }

        createGain() { return this.node('gain', { gain: param(1) }); }

        createBiquadFilter() {
            return this.node('filter', { type: 'lowpass', frequency: param(350), Q: param(1), gain: param(0) });
        }

        createStereoPanner() { return this.node('panner', { pan: param(0) }); }

        // A PannerNode, as a browser makes it: equal-power and falling off
        // with distance until told otherwise (2026-12-12, for the
        // campfire's placed voices, tests/nightmare-audio).
        createPanner() {
            return this.node('panner3d', {
                panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 1, rolloffFactor: 1,
                positionX: param(0), positionY: param(0), positionZ: param(0)
            });
        }

        createDynamicsCompressor() {
            return this.node('compressor', {
                threshold: param(-24), knee: param(30), ratio: param(12), attack: param(0.003), release: param(0.25)
            });
        }

        createConvolver() { return this.node('convolver', { buffer: null, normalize: true }); }

        createOscillator() {
            const n = this.node('oscillator', { type: 'sine', frequency: param(440), detune: param(0) });
            n.start = (t) => { n.started = t; };
            n.stop = (t) => { n.stopped = t; };
            return n;
        }

        createBufferSource() {
            const n = this.node('source', { buffer: null, loop: false, playbackRate: param(1) });
            n.start = (t, offset) => { n.started = t; n.offset = offset; };
            n.stop = (t) => { n.stopped = t; };
            return n;
        }

        createBuffer(channels, length, rate) {
            const data = Array.from({ length: channels }, () => new Float32Array(length));
            const buffer = { numberOfChannels: channels, length, sampleRate: rate, getChannelData: (c) => data[c] };
            record.buffers.push(buffer);
            return buffer;
        }

        // Like a browser, the context changes state a moment after it is asked.
        resume() {
            record.resumed += 1;
            return Promise.resolve().then(() => { this.state = 'running'; });
        }

        suspend() {
            record.suspended += 1;
            return Promise.resolve().then(() => { this.state = 'suspended'; });
        }

        close() {
            record.closed += 1;
            return Promise.resolve().then(() => { this.state = 'closed'; });
        }
    }

    record.Ctx = FakeAudioContext;
    win.AudioContext = FakeAudioContext;
    return record;
}

/** Every node `from` reaches, following connections (an AudioParam it is
 *  connected to counts as a stop). */
export function reaches(from, target) {
    const seen = new Set();
    const walk = (n) => {
        if (n === target) return true;
        if (!n || seen.has(n) || !n.to) return false;
        seen.add(n);
        return n.to.some(walk);
    };
    return walk(from);
}

/** Fire `ended` on every source that has a listener for it. */
export function endAll(record) {
    for (const n of record.nodes) if (n.listeners.ended) n.listeners.ended();
}
