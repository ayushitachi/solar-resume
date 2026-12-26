// How powers sound. Everything is made on the spot from noise and a few plain tones, so there is nothing to download.
import type { Cue } from './powers';
import type { Score } from './sound';

export class SpellSound {
  private noise?: AudioBuffer;
  private hum: { gain: GainNode; stop: (at: number) => void } | null = null;
  private lastCut = 0;

  constructor(private score: Score) {}

  /** Noise through a narrow window that slides from one pitch to another. */
  private wind(from: number, to: number, long: number, level: number, width = 1.2, rise = 0.01) {
    const bus = this.score.bus;
    if (!bus) return;
    const { c, out } = bus,
      t = c.currentTime;
    if (!this.noise) {
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    s.buffer = this.noise;
    s.loop = true;
    f.type = 'bandpass';
    f.Q.value = width;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(1e-4, t);
    g.gain.exponentialRampToValueAtTime(level, t + rise);
    g.gain.exponentialRampToValueAtTime(1e-4, t + long);
    s.connect(f);
    f.connect(g);
    g.connect(out);
    s.start(t, Math.random() * 1.5);
    s.stop(t + long + 0.02);
  }
  private tone(from: number, to: number, long: number, level: number, type: OscillatorType = 'sine', late = 0) {
    const bus = this.score.bus;
    if (!bus) return;
    const { c, out } = bus,
      t = c.currentTime + late,
      o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(1e-4, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.008);
    g.gain.exponentialRampToValueAtTime(1e-4, t + long);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + long + 0.02);
  }
  /** A low hum for as long as things are being pulled. */
  private hold(on: boolean) {
    const bus = this.score.bus;
    if (this.hum) {
      const { c } = bus ?? { c: this.score.ctx };
      this.hum.gain.gain.setTargetAtTime(0, c.currentTime, 0.08);
      this.hum.stop(c.currentTime + 0.6);
      this.hum = null;
    }
    if (!on || !bus) return;
    const { c, out } = bus,
      t = c.currentTime,
      gain = c.createGain(),
      waver = c.createOscillator(),
      depth = c.createGain(),
      parts = [46, 69.4, 92.6].map((hz, i) => {
        const o = c.createOscillator(),
          g = c.createGain();
        o.type = i ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(hz * 0.6, t);
        o.frequency.exponentialRampToValueAtTime(hz, t + 1.4);
        depth.connect(o.detune);
        g.gain.value = [1, 0.4, 0.25][i];
        o.connect(g);
        g.connect(gain);
        o.start(t);
        return o;
      });
    waver.frequency.value = 6.5;
    depth.gain.value = 22;
    waver.connect(depth);
    waver.start(t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.26, t + 0.5);
    gain.connect(out);
    this.hum = { gain, stop: (at) => [...parts, waver].forEach((o) => o.stop(at)) };
  }

  play(cue: Cue, much: number) {
    const bus = this.score.bus;
    if (cue === 'release') this.hold(false);
    if (!bus) return;
    if (cue === 'slash') {
      this.wind(6800, 1300, 0.2, 0.55, 1.6, 0.012);
      this.tone(3900, 2500, 0.26, 0.028, 'triangle'); // steel
    } else if (cue === 'cut') {
      // Many at once would only be noise.
      if (bus.c.currentTime - this.lastCut < 0.045) return;
      this.lastCut = bus.c.currentTime;
      this.wind(2600 / much, 320, 0.22, 0.3, 0.8, 0.004);
      this.tone(170 / much, 62, 0.2, 0.2);
    } else if (cue === 'pull') {
      this.hold(true);
      this.wind(160, 900, 1.1, 0.16, 1.5, 0.7);
    } else if (cue === 'release' && much) {
      this.wind(500, 2600, 0.4, 0.4, 0.9, 0.03);
      this.tone(120, 48, 0.5, 0.35);
    } else if (cue === 'push') {
      this.tone(130, 34, 0.75, 0.55);
      this.wind(420, 130, 0.75, 0.6, 0.6, 0.02);
    } else if (cue === 'fire') {
      this.wind(380, 1700, 0.7, 0.42, 0.9, 0.09);
    } else if (cue === 'blast') {
      this.tone(96, 26, 1.4, 0.7);
      this.wind(900, 70, 1.6, 0.8, 0.45, 0.006);
    } else if (cue === 'gate') {
      // A great bell under the ground, and three voices a hair apart.
      this.tone(58, 38, 3.2, 0.6);
      for (const [hz, level] of [
        [73.4, 0.16],
        [110.6, 0.09],
        [155.6, 0.06],
        [233, 0.03],
      ])
        this.tone(hz, hz * 0.985, 5.5, level, 'triangle', 0.25);
      this.wind(120, 420, 1.5, 0.35, 0.8, 0.9);
    }
  }
}
