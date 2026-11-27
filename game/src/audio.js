// audio.js — procedural Web Audio sound effects, no audio files.
// Every sound is synthesized from oscillators and filtered noise, so the
// game ships zero audio assets and works fully offline. The context is
// created lazily on the first user gesture (the Start click), per browser
// autoplay rules. M toggles mute.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.stepFlip = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  // A short oscillator blip with a pitch slide.
  blip(freqFrom, freqTo, seconds, type, volume, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  // A burst of filtered noise (footsteps, whooshes, oven hiss).
  noise(seconds, filterFreq, volume, when = 0, type = 'bandpass') {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
    src.stop(t0 + seconds + 0.02);
  }

  // Pip's gobble: three fast descending clucks.
  gobble() {
    this.blip(520, 240, 0.09, 'square', 0.16, 0);
    this.blip(470, 210, 0.09, 'square', 0.16, 0.1);
    this.blip(600, 260, 0.12, 'square', 0.18, 0.2);
  }

  // Alternating soft footstep ticks while Pip runs.
  step() {
    this.stepFlip = !this.stepFlip;
    this.noise(0.05, this.stepFlip ? 900 : 700, 0.07);
  }

  // Farmer spots Pip: a sharp two-note alarm.
  alarm() {
    this.blip(660, 660, 0.1, 'triangle', 0.22, 0);
    this.blip(880, 880, 0.16, 'triangle', 0.22, 0.11);
  }

  // Feather Dash whoosh.
  dash() { this.noise(0.18, 1400, 0.16, 0, 'highpass'); }

  // Oven heat pulse hiss.
  ovenHiss() { this.noise(0.5, 500, 0.1, 0, 'lowpass'); }

  // Carving knife sweep.
  knifeWhoosh() { this.noise(0.22, 2400, 0.14, 0, 'bandpass'); }

  // Damage thud + low buzz.
  damage() {
    this.noise(0.18, 300, 0.28, 0, 'lowpass');
    this.blip(140, 60, 0.25, 'sawtooth', 0.18, 0);
  }

  // Kernel pickup chirp.
  pickup() {
    this.blip(880, 880, 0.07, 'sine', 0.16, 0);
    this.blip(1320, 1320, 0.1, 'sine', 0.16, 0.07);
  }

  // Zone cleared: a bright three-note hop.
  zoneClear() {
    this.blip(523, 523, 0.1, 'triangle', 0.18, 0);
    this.blip(659, 659, 0.1, 'triangle', 0.18, 0.1);
    this.blip(784, 784, 0.16, 'triangle', 0.18, 0.2);
  }

  // Escape fanfare: a little harvest arpeggio.
  escapeJingle() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((n, i) => this.blip(n, n, 0.16, 'triangle', 0.2, i * 0.11));
  }

  // Caught: a sad descending line.
  caughtSting() {
    const notes = [392, 330, 262, 196];
    notes.forEach((n, i) => this.blip(n, n, 0.22, 'sawtooth', 0.12, i * 0.16));
  }
}
