// The score: four layers of one piece, played in step. Where you are decides how much of each you hear.
const LAYERS = ['air', 'drums', 'chant', 'piano'],
  LOOP = 144,
  LEAD = 1; // each file has a second of the loop repeated at both ends
const MIX: Record<string, number[]> = {
  // the same order as LAYERS
  intro: [0.75, 0, 0.75, 1.15],
  overview: [0.75, 0.35, 0.85, 1.1],
  sun: [0.7, 0.1, 0.6, 1.25],
  hole: [0.9, 0.45, 1.1, 0.9],
  world: [0.75, 0.5, 0.9, 1.1],
  ground: [0.8, 0.8, 1.0, 1.05],
  ship: [0.8, 0.95, 0.85, 1.05],
  voyage: [0.8, 0.9, 1.05, 1.1],
  inside: [0.8, 0, 0.45, 0.3],
  beyond: [1.0, 0, 0.35, 1.3],
  gate: [1.0, 0.2, 0.9, 1.0],
  tunnel: [1.1, 0.9, 1.1, 0.4],
  light: [1.0, 0, 0.5, 0],
};
// What each world sounds like up close. Bands of noise: [centre in Hz, width, level, how fast it swells, how much].
const PLACE: Record<string, Surroundings> = {
  shigoto: {
    air: [
      [480, 0.6, 0.1, 0.07, 0.7],
      [1500, 0.5, 0.05, 0.04, 0.3],
    ],
    bell: { notes: [1568, 1760, 2093, 2349], every: 5, level: 0.009, ring: 0.5 },
  }, // wind in the grass, falling water, a bird now and then
  taito: {
    air: [[420, 0.7, 0.1, 0.07, 0.6]],
    bell: { notes: [1175, 1397, 1568, 1760, 2093], every: 2.4, level: 0.016, ring: 1.8 },
  }, // a high breeze, and small bells hung in the trees
  srishti: {
    air: [
      [380, 0.5, 0.26, 0.11, 0.8],
      [1900, 0.6, 0.05, 0.11, 0.9],
    ],
    call: { every: 17, from: 190, to: 95, level: 0.05 },
  }, // swell, and something large singing below
  afrek: {
    air: [
      [520, 1.6, 0.16, 0.06, 0.8],
      [1300, 2.5, 0.05, 0.09, 0.9],
    ],
    bell: { notes: [932, 1047], every: 5, level: 0.01, ring: 0.5 },
  }, // wind, and harness bells
  yachay: {
    air: [
      [900, 2.2, 0.07, 0.05, 0.9],
      [300, 0.8, 0.1, 0.04, 0.6],
    ],
    bell: { notes: [659, 784, 880, 988], every: 7, level: 0.012, ring: 2.6 },
  },
  korero: {
    air: [
      [330, 0.5, 0.24, 0.1, 0.85],
      [2400, 0.7, 0.045, 0.1, 0.95],
    ],
    call: { every: 23, from: 150, to: 82, level: 0.045 },
  },
  wimbo: {
    air: [
      [520, 1.4, 0.07, 0.05, 0.8],
      [130, 2.5, 0.12, 0.08, 0.5],
    ],
    bell: { notes: [294, 349, 440, 523, 587], every: 3, level: 0.014, ring: 2.4 },
  }, // a warm wind, and strings that answer it
  taith: {
    air: [
      [170, 0.6, 0.5, 0.06, 0.6],
      [700, 1.8, 0.05, 0.16, 0.95],
    ],
    call: { every: 15, from: 240, to: 110, level: 0.04 },
  }, // deep water, and a whale a long way off
  eiga: {
    air: [
      [240, 0.7, 0.14, 0.04, 0.6],
      [3200, 2.5, 0.02, 2.2, 0.8],
    ],
    bell: { notes: [440, 554, 659], every: 9, level: 0.01, ring: 3 },
  }, // the flutter of a projector
};

// Inside the black hole: a wide, slow breath, and glass a long way off.
PLACE.inside = {
  air: [
    [180, 0.9, 0.2, 0.06, 0.9],
    [1500, 3, 0.03, 0.045, 0.95],
  ],
  bell: { notes: [1175, 1397, 1760, 2349], every: 6, level: 0.009, ring: 4.5 },
};

type Band = [hz: number, width: number, level: number, rate: number, depth: number];
interface Surroundings {
  air: Band[];
  bell?: { notes: number[]; every: number; level: number; ring: number };
  call?: { every: number; from: number; to: number; level: number };
}
interface Sounding {
  gain: GainNode;
  nodes: AudioScheduledSourceNode[];
  timer: ReturnType<typeof setInterval>;
}

export class Score {
  on: boolean;
  mode: string;
  ctx!: AudioContext;
  private level: Record<string, GainNode>;
  private buffers: Record<string, AudioBuffer>;
  private voices: Record<string, { s: AudioBufferSourceNode; fade: GainNode }>;
  private master!: GainNode;
  private tone!: BiquadFilterNode;
  private zero = 0;
  private around: string | null = null;
  private place: Sounding | null = null;
  private noise?: AudioBuffer;
  private plucked: Record<number, { buffer: AudioBuffer; tune: number }> = {};

  constructor() {
    this.on = false;
    this.mode = 'intro';
    this.level = {};
    this.buffers = {};
    this.voices = {};
  }
  start() {
    const c = (this.ctx = new AudioContext({ sampleRate: 32000 }));
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.tone = c.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 14000;
    this.tone.Q.value = 0.4;
    const limit = c.createDynamicsCompressor();
    limit.threshold.value = -9;
    limit.ratio.value = 6;
    limit.attack.value = 0.01;
    limit.release.value = 0.3;
    this.tone.connect(this.master);
    this.master.connect(limit);
    limit.connect(c.destination);
    this.zero = c.currentTime;
    Promise.allSettled(LAYERS.map((name) => this.load(name)));
    document.addEventListener('visibilitychange', () => {
      if (!this.on) return;
      if (document.hidden) c.suspend();
      else c.resume();
    });
  }
  private async load(name: string) {
    const c = this.ctx,
      file = await fetch(`${import.meta.env.BASE_URL}music/${name}.mp3`),
      g = c.createGain();
    if (!file.ok) throw new Error(`${name}: ${file.status}`);
    const buffer = await c.decodeAudioData(await file.arrayBuffer());
    g.gain.value = 0;
    g.connect(this.tone);
    this.buffers[name] = buffer;
    this.play(name, g, c.currentTime + 0.05);
    this.level[name] = g;
    this.scene(this.mode);
  }
  /** Start a layer in the right bar, however late it arrives. */
  private play(name: string, out: AudioNode, at: number) {
    const s = this.ctx.createBufferSource(),
      fade = this.ctx.createGain();
    s.buffer = this.buffers[name];
    s.loop = true;
    s.loopStart = LEAD;
    s.loopEnd = LEAD + LOOP;
    s.connect(fade);
    fade.connect(out);
    fade.gain.setValueAtTime(0, at);
    fade.gain.linearRampToValueAtTime(1, at + 0.06);
    s.start(at, LEAD + ((((at - this.zero) % LOOP) + LOOP) % LOOP));
    this.voices[name] = { s, fade };
  }
  /** Where other sounds can join in, while the sound is on. */
  get bus() {
    return this.ctx && this.on ? { c: this.ctx, out: this.tone } : null;
  }
  /** Jump to a moment in the piece, given in seconds. */
  cue(seconds: number) {
    if (!this.ctx) return;
    const at = this.ctx.currentTime + 0.08;
    this.zero = at - seconds;
    for (const name of Object.keys(this.voices)) {
      const { s, fade } = this.voices[name];
      fade.gain.cancelScheduledValues(at);
      fade.gain.setValueAtTime(1, at);
      fade.gain.linearRampToValueAtTime(0, at + 0.7);
      s.stop(at + 0.8);
      this.play(name, this.level[name], at);
    }
  }
  /** Follow the visitor: 'intro', 'overview', 'sun', 'hole', 'ground', 'ship', 'voyage', or the key of a world. */
  scene(mode: string) {
    this.mode = mode;
    if (!this.ctx) return;
    const mix = MIX[mode] || MIX.world;
    LAYERS.forEach((name, i) => this.level[name]?.gain.setTargetAtTime(mix[i], this.ctx.currentTime, 1.3));
  }
  /** Bring up the sounds of a world while someone is standing on it, or none. */
  surround(key: string | null) {
    this.around = key;
    if (!this.ctx) return;
    const c = this.ctx,
      t = c.currentTime,
      old = this.place;
    this.place = null;
    if (old) {
      old.gain.gain.setTargetAtTime(0, t, 0.5);
      clearInterval(old.timer);
      setTimeout(() => {
        old.nodes.forEach((n) => n.stop());
        old.gain.disconnect();
      }, 3500);
    }
    const p = key ? PLACE[key] : null;
    if (!p) return;
    if (!this.noise) {
      this.noise = c.createBuffer(1, c.sampleRate * 7, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const gain = c.createGain(),
      nodes: AudioScheduledSourceNode[] = [];
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, t, 1.4);
    gain.connect(this.tone);
    for (const [hz, q, level, rate, depth] of p.air) {
      const s = c.createBufferSource(),
        f = c.createBiquadFilter(),
        g = c.createGain(),
        lfo = c.createOscillator(),
        d = c.createGain();
      s.buffer = this.noise;
      s.loop = true;
      f.type = 'bandpass';
      f.frequency.value = hz;
      f.Q.value = q;
      g.gain.value = level * (1 - depth / 2);
      lfo.frequency.value = rate;
      d.gain.value = (level * depth) / 2;
      lfo.connect(d);
      d.connect(g.gain);
      s.connect(f);
      f.connect(g);
      g.connect(gain);
      s.start(0, Math.random() * 6);
      lfo.start();
      nodes.push(s, lfo);
    }
    const call = p.call;
    const play = () => {
      if (!this.on || c.state !== 'running') return;
      const now = c.currentTime,
        o = c.createOscillator(),
        g = c.createGain();
      o.connect(g);
      g.connect(gain);
      g.gain.setValueAtTime(0, now);
      if (p.bell) {
        const b = p.bell;
        const o2 = c.createOscillator(),
          g2 = c.createGain();
        o.frequency.value = b.notes[Math.floor(Math.random() * b.notes.length)];
        o2.frequency.value = o.frequency.value * 2.76;
        g2.gain.value = 0.35;
        o2.connect(g2);
        g2.connect(g);
        g.gain.linearRampToValueAtTime(b.level, now + 0.006);
        g.gain.exponentialRampToValueAtTime(1e-4, now + b.ring);
        o2.start(now);
        o2.stop(now + b.ring);
        o.start(now);
        o.stop(now + b.ring);
      } else if (call) {
        const b = call;
        o.frequency.setValueAtTime(b.from * (0.9 + Math.random() * 0.2), now);
        o.frequency.exponentialRampToValueAtTime(b.to, now + 3.4);
        o.frequency.exponentialRampToValueAtTime(b.to * 1.35, now + 4.6);
        g.gain.linearRampToValueAtTime(b.level, now + 0.9);
        g.gain.linearRampToValueAtTime(0, now + 4.6);
        o.start(now);
        o.stop(now + 4.7);
      }
    };
    this.place = {
      gain,
      nodes,
      timer: setInterval(() => Math.random() < 0.7 && play(), (p.bell ?? call)!.every * 1000 * 0.7),
    };
  }
  /** A plucked string (Karplus and Strong's method), heard over the score. */
  pluck(note: number, side = 0, force = 1) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx,
      rate = c.sampleRate,
      hz = 440 * 2 ** ((note - 69) / 12);
    if (!this.plucked[note]) {
      const n = rate * 5,
        buffer = c.createBuffer(1, n, rate),
        d = buffer.getChannelData(0),
        lag = Math.round(rate / hz - 0.5);
      for (let i = 0; i < lag; i++) d[i] = (Math.random() * 2 - 1) * 0.8 + Math.sin((i / lag) * Math.PI * 2) * 0.6;
      for (let i = lag + 1; i < n; i++) d[i] = (d[i - lag] + d[i - lag - 1]) * 0.4985;
      for (let i = n - rate; i < n; i++) d[i] *= (n - i) / rate;
      this.plucked[note] = { buffer, tune: (hz * (lag + 0.5)) / rate };
    }
    const s = c.createBufferSource(),
      g = c.createGain(),
      p = c.createStereoPanner(),
      { buffer, tune } = this.plucked[note];
    s.buffer = buffer;
    s.playbackRate.value = tune;
    g.gain.value = 0.5 * force;
    p.pan.value = side;
    s.connect(g);
    g.connect(p);
    p.connect(this.tone);
    s.start();
  }
  /** One of the beings inside the black hole sings a note: a soft vowel, sliding up into tune, with a long tail. */
  voice(note: number, side = 0, level = 0.13) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx,
      t = c.currentTime,
      hz = 440 * 2 ** ((note - 57) / 12), // an octave above its string
      out = c.createGain(),
      pan = c.createStereoPanner(),
      waver = c.createOscillator(),
      depth = c.createGain();
    pan.pan.value = side;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(level, t + 0.16);
    out.gain.setTargetAtTime(level * 0.55, t + 0.2, 0.3);
    out.gain.setTargetAtTime(0, t + 0.75, 0.55);
    waver.frequency.value = 5.1;
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(16, t + 0.7); // hundredths of a semitone
    waver.connect(depth);
    waver.start(t);
    waver.stop(t + 4);
    for (const [times, part] of [
      [1, 1],
      [1.004, 0.6],
      [2, 0.26],
      [3, 0.09],
      [0.5, 0.35],
    ]) {
      const o = c.createOscillator(),
        g = c.createGain();
      o.frequency.setValueAtTime(hz * times * 0.94, t);
      o.frequency.exponentialRampToValueAtTime(hz * times, t + 0.18);
      depth.connect(o.detune);
      g.gain.value = part * 0.5;
      o.connect(g);
      g.connect(out);
      o.start(t);
      o.stop(t + 4);
    }
    // Two echoes, one on each side
    out.connect(pan);
    pan.connect(this.tone);
    for (const [late, much, where] of [
      [0.31, 0.32, -0.8],
      [0.53, 0.2, 0.8],
    ]) {
      const d = c.createDelay(1),
        g = c.createGain(),
        p = c.createStereoPanner();
      d.delayTime.value = late;
      g.gain.value = much;
      p.pan.value = where;
      out.connect(d);
      d.connect(g);
      g.connect(p);
      p.connect(this.tone);
    }
  }
  /** Something large comes up through the water. */
  surface(note: number) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx,
      t = c.currentTime,
      hz = 440 * 2 ** ((note - 81) / 12),
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(hz * 0.5, t);
    o.frequency.exponentialRampToValueAtTime(hz, t + 1.6);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.7);
    g.gain.exponentialRampToValueAtTime(1e-4, t + 3.4);
    o.connect(g);
    g.connect(this.tone);
    o.start(t);
    o.stop(t + 3.5);
  }
  /** A fingertip on the water. */
  drop(side = 0) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx,
      t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain(),
      p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, side));
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(980, t + 0.09);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.07, t + 0.008);
    g.gain.exponentialRampToValueAtTime(1e-4, t + 0.5);
    o.connect(g);
    g.connect(p);
    p.connect(this.tone);
    o.start(t);
    o.stop(t + 0.55);
  }
  /** The sky opens: a wide chord that fills slowly from the bottom. */
  open() {
    if (!this.ctx || !this.on) return;
    [26, 38, 45, 50, 57, 62, 66].forEach((note, i) => {
      const c = this.ctx,
        t = c.currentTime + i * 0.45,
        o = c.createOscillator(),
        g = c.createGain();
      o.frequency.value = 440 * 2 ** ((note - 69) / 12);
      o.type = i < 2 ? 'sine' : 'triangle';
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(i < 2 ? 0.16 : 0.05, t + 2.6);
      g.gain.setTargetAtTime(0, t + 5, 2.4);
      o.connect(g);
      g.connect(this.tone);
      o.start(t);
      o.stop(t + 16);
    });
  }
  /** The whale: three slow calls, each sliding down and back up. */
  song() {
    if (!this.ctx || !this.on) return;
    const c = this.ctx;
    for (const [start, from, to] of [
      [2, 165, 88],
      [10, 196, 110],
      [19, 147, 74],
    ]) {
      const t = c.currentTime + start,
        g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.09, t + 1.2);
      g.gain.linearRampToValueAtTime(0, t + 6);
      g.connect(this.tone);
      for (const [times, level] of [
        [1, 1],
        [2.01, 0.3],
        [3.02, 0.12],
      ]) {
        const o = c.createOscillator(),
          part = c.createGain();
        o.frequency.setValueAtTime(from * times, t);
        o.frequency.exponentialRampToValueAtTime(to * times, t + 3.6);
        o.frequency.exponentialRampToValueAtTime(to * times * 1.4, t + 6);
        part.gain.value = level;
        o.connect(part);
        part.connect(g);
        o.start(t);
        o.stop(t + 6.1);
      }
    }
  }
  /** The supernova: one deep note that sinks away. */
  boom() {
    if (!this.ctx || !this.on) return;
    const c = this.ctx,
      t = c.currentTime + 1.6,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(92, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 5);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.4, t + 0.15);
    g.gain.exponentialRampToValueAtTime(1e-4, t + 7);
    o.connect(g);
    g.connect(this.tone);
    o.start(t);
    o.stop(t + 7.1);
  }
  /** The scanner going out: one soft falling tone. */
  ping() {
    this.tones([[1180, 520, 0, 1.5, 0.07]]);
  }
  /** A ship jumping away: a rising rush, and then nothing. */
  leap() {
    this.tones([
      [70, 760, 0, 1.15, 0.07],
      [105, 1150, 0.05, 1.1, 0.03],
      [90, 34, 1.12, 1.4, 0.16],
    ]);
  }
  /** The engine on the way to the speed of light: on, or off. */
  rush(on: boolean) {
    const old = this.engine;
    this.engine = null;
    if (old) {
      old.gain.gain.setTargetAtTime(0, old.gain.context.currentTime, 0.4);
      old.tones.forEach((o) => o.stop(old.gain.context.currentTime + 2.5));
    }
    if (!on || !this.ctx || !this.on) return;
    const c = this.ctx,
      gain = c.createGain(),
      air = c.createBiquadFilter();
    gain.gain.value = 0;
    air.type = 'lowpass';
    air.frequency.value = 160;
    air.connect(gain);
    gain.connect(this.tone);
    const tones = [1, 1.006, 1.5].map((times) => {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 42 * times;
      o.connect(air);
      o.start();
      return o;
    });
    this.engine = { gain, air, tones };
  }
  /** How hard it is running, and how loud, both from 0 to 1. */
  push(hard: number, loud: number) {
    if (!this.engine) return;
    const { gain, air, tones } = this.engine,
      t = gain.context.currentTime;
    gain.gain.setTargetAtTime((0.05 + 0.05 * hard) * loud, t, 0.25);
    air.frequency.setTargetAtTime(150 + 750 * hard, t, 0.3);
    [1, 1.006, 1.5].forEach((times, i) => tones[i].frequency.setTargetAtTime(42 * times * (1 + hard), t, 0.3));
  }
  private engine: { gain: GainNode; air: BiquadFilterNode; tones: OscillatorNode[] } | null = null;
  /** Gliding tones: [from in Hz, to, when it starts, how long it lasts, level]. */
  private tones(all: [number, number, number, number, number][]) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx;
    for (const [from, to, start, long, level] of all) {
      const t = c.currentTime + start,
        o = c.createOscillator(),
        g = c.createGain();
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(to, t + long);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + 0.03);
      g.gain.exponentialRampToValueAtTime(1e-4, t + long);
      o.connect(g);
      g.connect(this.tone);
      o.start(t);
      o.stop(t + long + 0.05);
    }
  }
  /** Something lost, answering. Far away it is hiss with a dull, wavering tune in it. Close by the tune rings clear. */
  call(notes: number[], clear: number, side = 0) {
    if (!this.ctx || !this.on) return;
    const c = this.ctx,
      now = c.currentTime,
      pan = c.createStereoPanner(),
      air = c.createBiquadFilter(),
      hiss = c.createBufferSource(),
      band = c.createBiquadFilter(),
      veil = c.createGain(),
      long = 0.24 * notes.length + 0.5;
    pan.pan.value = side;
    pan.connect(this.tone);
    air.type = 'lowpass';
    air.frequency.value = 480 * 14 ** clear;
    air.connect(pan);
    if (!this.hiss) {
      this.hiss = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.hiss.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    hiss.buffer = this.hiss;
    hiss.loop = true;
    band.type = 'bandpass';
    band.frequency.value = 900;
    band.Q.value = 0.8;
    veil.gain.setValueAtTime(0, now);
    veil.gain.linearRampToValueAtTime(0.075 * (1 - clear) ** 1.5, now + 0.12);
    veil.gain.linearRampToValueAtTime(0, now + long);
    hiss.connect(band);
    band.connect(veil);
    veil.connect(pan);
    hiss.start(now);
    hiss.stop(now + long);
    notes.forEach((note, i) => {
      const t = now + i * 0.24,
        hz = 440 * 2 ** ((note + 12 - 69) / 12),
        g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.05 + 0.07 * clear, t + 0.02);
      g.gain.exponentialRampToValueAtTime(1e-4, t + 0.5 + clear * 1.3);
      g.connect(air);
      for (const [times, level] of [
        [1, 1],
        [2, 0.3 * clear],
        [3.01, 0.14 * clear],
      ]) {
        const o = c.createOscillator(),
          part = c.createGain();
        o.frequency.value = hz * times;
        o.detune.value = (Math.random() - 0.5) * 90 * (1 - clear); // out of tune until it is near
        part.gain.value = level;
        o.connect(part);
        part.connect(g);
        o.start(t);
        o.stop(t + 1.9);
      }
    });
  }
  private hiss?: AudioBuffer;
  /** Close the sound down for a moment, as when falling through cloud. */
  muffle(seconds: number) {
    if (!this.ctx) return;
    const f = this.tone.frequency,
      t = this.ctx.currentTime;
    f.cancelScheduledValues(t);
    f.setTargetAtTime(420, t, seconds * 0.25);
    f.setTargetAtTime(14000, t + seconds, 0.7);
  }
  toggle(on = !this.on) {
    if (!this.ctx) {
      this.start();
      this.surround(this.around);
    }
    this.on = on;
    if (on) this.ctx.resume();
    this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, on ? 0.9 : 0.35);
    return on;
  }
}
