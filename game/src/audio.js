// Emberfist — sound. Every effect is synthesised with WebAudio: no audio
// files, no network. The context is created on the first user gesture
// (browsers block audio before one), and every call is a no-op until then.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
  }
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }
  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  _noise(dur, vol, filterFreq, type = 'bandpass') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }
  jab() { this._noise(0.07, 0.5, 900); this._tone(180, 0.08, 'sine', 0.5, 70); }
  kick() { this._noise(0.12, 0.7, 500); this._tone(120, 0.14, 'sine', 0.7, 45); }
  block() { this._tone(1400, 0.05, 'square', 0.18, 900); this._noise(0.05, 0.25, 3000, 'highpass'); }
  whoosh() { this._noise(0.16, 0.35, 1200); }
  special() { this._tone(220, 0.25, 'sawtooth', 0.35, 880); this._noise(0.22, 0.4, 1600); }
  slam() { this._noise(0.3, 0.8, 220, 'lowpass'); this._tone(70, 0.3, 'sine', 0.8, 30); }
  ko() { this._tone(55, 0.7, 'sine', 0.9, 28); this._noise(0.5, 0.7, 300, 'lowpass'); }
  round() { this._tone(660, 0.18, 'triangle', 0.4); this._tone(990, 0.3, 'triangle', 0.35); }
  win() {
    if (!this.ctx) return;
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.22, 'triangle', 0.4), i * 110);
    });
  }
}
