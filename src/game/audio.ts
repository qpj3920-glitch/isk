import { useGameStore } from './store';

type SoundName =
  | 'ui' | 'swing' | 'hit' | 'crit' | 'magic' | 'heal' | 'parry' | 'pickup'
  | 'levelup' | 'death' | 'boss' | 'dash' | 'error' | 'reveal' | 'meteor' | 'smite';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientStarted = false;

  private ensure(): AudioContext | null {
    if (!useGameStore.getState().sfx) return null;
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    }
    try {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.42;
      this.master.connect(this.ctx.destination);
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock(): void {
    this.ensure();
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slide?: number, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, vol: number, filter: number, q = 1, delay = 0) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + delay;
    const length = Math.ceil(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = filter;
    bp.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp).connect(gain).connect(this.master);
    src.start(t0);
  }

  play(name: SoundName, intensity = 1): void {
    if (!useGameStore.getState().sfx) return;
    switch (name) {
      case 'ui':
        this.tone(660, 0.05, 'sine', 0.08, 880);
        break;
      case 'swing':
        this.noise(0.16, 0.16 * intensity, 1400, 1.4);
        break;
      case 'hit':
        this.noise(0.12, 0.24 * intensity, 320, 0.8);
        this.tone(110, 0.12, 'square', 0.07 * intensity, 60);
        break;
      case 'crit':
        this.noise(0.2, 0.28 * intensity, 900, 1.1);
        this.tone(220, 0.18, 'sawtooth', 0.09, 90);
        this.tone(880, 0.12, 'sine', 0.08, 440, 0.02);
        break;
      case 'magic':
        this.tone(320, 0.28, 'sine', 0.14, 780);
        this.tone(480, 0.32, 'triangle', 0.09, 1200, 0.02);
        this.noise(0.25, 0.06, 2400, 2);
        break;
      case 'heal':
        [523, 659, 784].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.09, f * 1.01, i * 0.06));
        break;
      case 'parry':
        this.tone(1320, 0.18, 'square', 0.12, 1980);
        this.tone(880, 0.22, 'sine', 0.1, 1760);
        this.noise(0.08, 0.12, 4000, 3);
        break;
      case 'pickup':
        this.tone(880, 0.1, 'sine', 0.1, 1320);
        this.tone(1320, 0.14, 'sine', 0.08, 1760, 0.06);
        break;
      case 'levelup':
        [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.12, f, i * 0.09));
        break;
      case 'death':
        this.tone(220, 1.2, 'sawtooth', 0.12, 55);
        this.tone(110, 1.4, 'sine', 0.1, 40);
        this.noise(1.0, 0.08, 240, 0.6);
        break;
      case 'boss':
        this.tone(70, 1.6, 'sawtooth', 0.16, 45);
        this.tone(140, 1.2, 'square', 0.07, 90);
        this.noise(1.2, 0.09, 160, 0.7);
        break;
      case 'dash':
        this.noise(0.22, 0.12, 900, 0.9);
        this.tone(300, 0.15, 'sine', 0.05, 700);
        break;
      case 'error':
        this.tone(180, 0.16, 'square', 0.07, 120);
        break;
      case 'reveal':
        this.tone(392 + intensity * 220, 0.6, 'triangle', 0.11, 784 + intensity * 220);
        this.tone(523 + intensity * 220, 0.7, 'sine', 0.09, 1046 + intensity * 220, 0.05);
        break;
      case 'meteor':
        this.noise(0.8, 0.16, 220, 0.6);
        this.tone(90, 0.7, 'sawtooth', 0.12, 40);
        break;
      case 'smite':
        this.tone(1400, 0.9, 'sawtooth', 0.16, 80);
        this.noise(0.9, 0.2, 1800, 1.2);
        break;
    }
  }

  startAmbient(): void {
    const ctx = this.ensure();
    if (!ctx || !this.master || this.ambientStarted) return;
    this.ambientStarted = true;
    const pad = ctx.createGain();
    pad.gain.value = 0.022;
    pad.connect(this.master);
    [55, 82.4, 110, 164.8].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.05 + i * 0.017;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.6 + i * 0.2;
      lfo.connect(lfoGain).connect(osc.frequency);
      osc.connect(pad);
      osc.start();
      lfo.start();
    });
  }
}

export const audio = new AudioEngine();
