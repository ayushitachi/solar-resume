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
};
// What each world sounds like up close. Bands of noise: [centre in Hz, width, level, how fast it swells, how much].
const PLACE: Record<string, Surroundings> = {
  shigoto: {
    air: [
      [110, 0.8, 0.5, 0.05, 0.3],
      [620, 0.6, 0.05, 0.13, 0.7],
    ],
    bell: { notes: [523, 587, 784], every: 11, level: 0.02, ring: 3.5 },
  }, // the hum of a city, a far-off temple bell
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
