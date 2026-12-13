// All sound in Cindervault Descent is synthesised live with WebAudio:
// no audio files, no network. A tiny furnace-themed synth: low thuds for
// hits, a bright clang for block, crackle noise for burn, soft chimes for
// rewards and a rising arpeggio when the Furnace Heart falls.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch { this.ctx = null; }
  }
  tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  noise(dur, vol = 0.3, freq = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 0.8;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t0);
  }
  click() { this.tone(660, 0.06, 'triangle', 0.25); }
  draw() { this.noise(0.08, 0.15, 2400); this.tone(520, 0.07, 'triangle', 0.15); }
  play() { this.noise(0.1, 0.2, 1800); this.tone(440, 0.09, 'triangle', 0.2, 620); }
  hit(big = false) { this.tone(big ? 120 : 160, 0.16, 'sawtooth', 0.35, 55); this.noise(0.12, 0.3, 700); }
  block() { this.tone(880, 0.12, 'square', 0.12); this.tone(1320, 0.1, 'square', 0.08, null, 0.03); }
  burn() { this.noise(0.28, 0.25, 3000); this.tone(220, 0.25, 'sawtooth', 0.1, 440); }
  hurt() { this.tone(200, 0.2, 'sawtooth', 0.3, 70); this.noise(0.15, 0.25, 500); }
  coin() { this.tone(990, 0.08, 'sine', 0.25); this.tone(1480, 0.12, 'sine', 0.22, null, 0.07); }
  reward() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.25, null, i * 0.09)); }
  victory() { [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.28, null, i * 0.13)); }
  defeat() { [330, 262, 196, 131].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.25, null, i * 0.16)); }
  turn() { this.tone(392, 0.08, 'sine', 0.2); this.tone(587, 0.1, 'sine', 0.18, null, 0.06); }
}
