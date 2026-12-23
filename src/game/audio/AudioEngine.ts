import { clamp } from '../core/math.ts';
import type { BikeSpec } from '../vehicles/bikes.ts';

export interface AudioFrame {
  rpm: number; load: number; speed: number; skid: number; horn: boolean; rain: number; night: number; town: number;
  trainD: number; trainPan: number; bell: number; paused: boolean;
}

/** Everything is synthesised: no samples to download or license. */
export class AudioEngine {
  ctx: AudioContext | null = null;
  volumes = { master: 0.8, engine: 0.8, world: 0.8 };
  private out!: GainNode;
  private engineBus!: GainNode;
  private worldBus!: GainNode;
  private eng: AudioBufferSourceNode | null = null;
  private engGain!: GainNode;
  private engLP!: BiquadFilterNode;
  private engPeak!: BiquadFilterNode;
  private horn!: GainNode;
  private loops: Record<string, { g: GainNode; f: BiquadFilterNode; p?: StereoPannerNode }> = {};
  private noise!: AudioBuffer;
  private spec: BikeSpec | null = null;
  private chirp = 1;
  private bellT = 0;
  private baseHz = 40;

  /** Must be called from a user gesture. */
  start() {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const c = (this.ctx = new AudioContext());
    this.out = c.createGain();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    this.out.connect(comp).connect(c.destination);
    this.engineBus = c.createGain();
    this.worldBus = c.createGain();
    this.engineBus.connect(this.out);
    this.worldBus.connect(this.out);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.noise.getChannelData(0);
    let b = 0;
    for (let i = 0; i < d.length; i++) {
      b = b * 0.6 + (Math.random() * 2 - 1) * 0.4;
      d[i] = b;
    }
    this.loop('wind', 'bandpass', 500, 0.5);
    this.loop('skid', 'bandpass', 1700, 3.5);
    this.loop('rain', 'highpass', 2200, 0.4);
    this.loop('murmur', 'bandpass', 420, 0.8);
    this.loop('train', 'lowpass', 190, 0.9, true);
    this.loop('crickets', 'bandpass', 4300, 16);

    this.engLP = c.createBiquadFilter();
    this.engLP.type = 'lowpass';
    this.engPeak = c.createBiquadFilter();
    this.engPeak.type = 'peaking';
    this.engPeak.frequency.value = 170;
    this.engPeak.gain.value = 7;
    this.engGain = c.createGain();
    this.engGain.gain.value = 0;
    this.engLP.connect(this.engPeak).connect(this.engGain).connect(this.engineBus);

    this.horn = c.createGain();
    this.horn.gain.value = 0;
    const hf = c.createBiquadFilter();
    hf.type = 'bandpass';
    hf.frequency.value = 1100;
    hf.Q.value = 0.8;
    for (const f of [415, 523]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      o.connect(hf);
      o.start();
    }
    hf.connect(this.horn).connect(this.worldBus);
    this.setVolumes(this.volumes);
    if (this.spec) this.setBike(this.spec);
  }

  private loop(name: string, type: BiquadFilterType, freq: number, q: number, pan = false) {
    const c = this.ctx!;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.value = 0;
    s.connect(f).connect(g);
    let p: StereoPannerNode | undefined;
    if (pan) {
      p = c.createStereoPanner();
      g.connect(p).connect(this.worldBus);
    } else g.connect(this.worldBus);
    s.start(0, Math.random() * 2);
    this.loops[name] = { g, f, p };
  }

  /** Bake a loop of firing pulses for this engine; pitch follows rpm via playback rate. */
  setBike(spec: BikeSpec) {
    this.spec = spec;
    const c = this.ctx;
    if (!c) return;
    this.eng?.stop();
    const pulses = 24;
    const sr = c.sampleRate;
    const per = Math.round(sr / this.baseHz);
    const buf = c.createBuffer(1, per * pulses, sr);
    const d = buf.getChannelData(0);
    const deep = spec.style === 'classic' ? 0.62 : spec.style === 'sport' ? 1.45 : 1;
    for (let p = 0; p < pulses; p++) {
      const amp = 0.8 + Math.random() * 0.3;
      const at = p * per + Math.round((Math.random() - 0.5) * per * 0.03);
      for (let i = 0; i < per * 2; i++) {
        const t = i / sr;
        const k = (at + i + d.length) % d.length;
        const body = Math.sin(2 * Math.PI * 92 * deep * t) * Math.exp(-t * 58) + 0.55 * Math.sin(2 * Math.PI * 215 * deep * t + 0.6) * Math.exp(-t * 95);
        const crack = (Math.random() * 2 - 1) * Math.exp(-t * 260) * 0.5;
        d[k] += amp * (body + crack) * Math.min(1, t * 1800);
      }
    }
    const s = c.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    s.connect(this.engLP);
    s.start();
    this.eng = s;
  }

  setVolumes(v: { master: number; engine: number; world: number }) {
    this.volumes = v;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.out.gain.setTargetAtTime(v.master, t, 0.05);
    this.engineBus.gain.setTargetAtTime(v.engine, t, 0.05);
    this.worldBus.gain.setTargetAtTime(v.world, t, 0.05);
  }

  update(dt: number, f: AudioFrame) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    const t = c.currentTime;
    const set = (p: AudioParam, v: number, k = 0.06) => p.setTargetAtTime(v, t, k);
    const live = f.paused ? 0 : 1;
    if (this.eng && this.spec) {
      const hz = (f.rpm / 120) * this.spec.cyl;
      set(this.eng.playbackRate, clamp(hz / this.baseHz, 0.18, 6), 0.03);
      const k = f.rpm / this.spec.redline;
      set(this.engLP.frequency, 420 + 3600 * k * (0.35 + 0.65 * f.load));
      set(this.engGain.gain, live * (0.16 + 0.2 * k + 0.2 * f.load));
    }
    set(this.horn.gain, live && f.horn ? 0.3 : 0, 0.015);
    const L = this.loops;
    set(L.wind.g.gain, live * clamp(f.speed / 42, 0, 1) ** 2 * 0.75);
    set(L.wind.f.frequency, 340 + f.speed * 24);
    set(L.skid.g.gain, live * f.skid * 0.5, 0.03);
    set(L.rain.g.gain, live * f.rain * 0.2, 0.4);
    set(L.murmur.g.gain, live * f.town * 0.09, 0.6);
    set(L.crickets.g.gain, live * f.night * (1 - f.town * 0.6) * (0.11 + 0.08 * Math.sin(t * 24)), 0.02);
    const near = clamp(1 - f.trainD / 190, 0, 1);
    set(L.train.g.gain, live * near * near * 2.6 * (0.8 + 0.2 * Math.sin(t * 15)), 0.05);
    set(L.train.p!.pan, f.trainPan, 0.1);
    if (f.paused) return;
    this.bellT -= dt;
    if (f.bell > 0.02 && this.bellT <= 0) {
      this.bellT = 0.42;
      this.tone(1240, 0.5, 0.13 * f.bell, 'triangle', 1235);
    }
    this.chirp -= dt;
    if (this.chirp <= 0) {
      this.chirp = 0.5 + Math.random() * 3.2;
      if (f.night < 0.6 && f.rain < 0.4) {
        const b = 2300 + Math.random() * 2200;
        const n = 2 + Math.floor(Math.random() * 4);
        const pan = Math.random() * 1.6 - 0.8;
        for (let i = 0; i < n; i++) this.tone(b * (1 + Math.random() * 0.12), 0.07, 0.03 * (1 - f.town * 0.5), 'sine', b * 1.25, i * 0.12, pan);
      }
    }
  }

  tone(freq: number, dur: number, vol: number, type: OscillatorType = 'sine', to = freq, delay = 0, pan = 0) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const p = c.createStereoPanner();
    p.pan.value = pan;
    o.connect(g).connect(p).connect(this.worldBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  thump(k: number) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1800, t);
    f.frequency.exponentialRampToValueAtTime(120, t + 0.3);
    const g = c.createGain();
    g.gain.setValueAtTime(clamp(k, 0.1, 1) * 1.6, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    s.connect(f).connect(g).connect(this.worldBus);
    s.start(t, Math.random());
    s.stop(t + 0.45);
    this.tone(110, 0.25, 0.5 * k, 'sine', 45);
  }

  /** Someone else's horn, attenuated and panned. */
  honk(dist: number, pan: number, kind: 'small' | 'big' | 'train') {
    const v = clamp(1 - dist / (kind === 'train' ? 420 : 110), 0, 1) ** 2 * (kind === 'train' ? 0.35 : 0.16);
    if (v < 0.004) return;
    const F = kind === 'train' ? [277, 330, 415] : kind === 'big' ? [294, 370] : [520, 660];
    const len = kind === 'train' ? 1.7 : 0.22;
    for (const f of F) {
      this.tone(f, len, v, 'sawtooth', f * 0.985, 0, pan);
      if (kind !== 'train') this.tone(f, len, v, 'sawtooth', f, 0.3, pan);
    }
  }

  ui(kind: 'click' | 'check' | 'win' | 'fail' | 'warn' | 'find') {
    if (kind === 'click') this.tone(620, 0.06, 0.12, 'triangle', 880);
    if (kind === 'check') [660, 990].forEach((f, i) => this.tone(f, 0.22, 0.2, 'triangle', f, i * 0.08));
    if (kind === 'find') [523, 659, 784].forEach((f, i) => this.tone(f, 0.3, 0.16, 'triangle', f, i * 0.09));
    if (kind === 'win') [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.5, 0.22, 'triangle', f, i * 0.13));
    if (kind === 'fail') [392, 330, 262].forEach((f, i) => this.tone(f, 0.45, 0.2, 'triangle', f, i * 0.17));
    if (kind === 'warn') [440, 440].forEach((f, i) => this.tone(f, 0.12, 0.2, 'square', f, i * 0.16));
  }
}
