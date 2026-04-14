// ── Procedural Audio Engine ─────────────────────────────────────
// Generates all sound effects from Web Audio API — no asset files needed

export default class Audio {
  ctx: AudioContext | null;
  enabled: boolean;
  volume: number;

  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.5;
  }

  init() {
    try {
      const windowAny = window as any;
      const AC = window.AudioContext || windowAny.webkitAudioContext;
      this.ctx = new AC();
    } catch { /* Audio not available */ }
  }

  resume() {
    if (this.ctx?.state === 'suspended') this.ctx.resume();
  }

  _gain(vol: number) {
    if (!this.ctx) throw new Error('AudioContext not initialized');
    const g = this.ctx.createGain();
    g.gain.value = vol * this.volume;
    g.connect(this.ctx.destination);
    return g;
  }

  play(name: string) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    try {
      const methodName = '_' + name;
      if (typeof (this as any)[methodName] === 'function') {
        (this as any)[methodName]();
      }
    } catch { /* ignore */ }
  }

  // ── Sound Effects ──

  _slash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this._gain(0.25);
    const noise = this._createNoise(0.08);
    noise.connect(g);
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(80, t + 0.1);
    o.connect(g);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.start(t); o.stop(t + 0.12);
  }

  _heavySlash() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this._gain(0.35);
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.2);
    o.connect(g);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.start(t); o.stop(t + 0.25);
    const noise = this._createNoise(0.15);
    noise.connect(g);
  }

  _hit() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this._gain(0.4);
    o.type = 'triangle';
    o.frequency.setValueAtTime(300, t);
    o.frequency.exponentialRampToValueAtTime(60, t + 0.08);
    o.connect(g);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.start(t); o.stop(t + 0.1);
    const noise = this._createNoise(0.06);
    const ng = this._gain(0.3);
    noise.connect(ng);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  }

  _block() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this._gain(0.3);
    o.type = 'square';
    o.frequency.setValueAtTime(800, t);
    o.frequency.exponentialRampToValueAtTime(200, t + 0.05);
    o.connect(g);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    o.start(t); o.stop(t + 0.06);
  }

  _dodge() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this._gain(0.2);
    o.type = 'sine';
    o.frequency.setValueAtTime(200, t);
    o.frequency.exponentialRampToValueAtTime(400, t + 0.1);
    o.connect(g);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.start(t); o.stop(t + 0.15);
  }

  _kick() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this._gain(0.35);
    o.type = 'sine';
    o.frequency.setValueAtTime(160, t);
    o.frequency.exponentialRampToValueAtTime(50, t + 0.12);
    o.connect(g);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    o.start(t); o.stop(t + 0.15);
  }

  _special() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Rising tone
    const o1 = this.ctx.createOscillator();
    const g = this._gain(0.3);
    o1.type = 'sine';
    o1.frequency.setValueAtTime(200, t);
    o1.frequency.exponentialRampToValueAtTime(800, t + 0.2);
    o1.connect(g);
    g.gain.setValueAtTime(0.3 * this.volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o1.start(t); o1.stop(t + 0.4);
    // Impact
    const o2 = this.ctx.createOscillator();
    const g2 = this._gain(0.4);
    o2.type = 'sawtooth';
    o2.frequency.setValueAtTime(100, t + 0.2);
    o2.frequency.exponentialRampToValueAtTime(30, t + 0.5);
    o2.connect(g2);
    g2.gain.setValueAtTime(0, t);
    g2.gain.linearRampToValueAtTime(0.4 * this.volume, t + 0.2);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o2.start(t); o2.stop(t + 0.5);
  }

  _ko() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = this.ctx.createOscillator();
      const g = this._gain(0.25);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(200 - i * 50, t + i * 0.15);
      o.frequency.exponentialRampToValueAtTime(30, t + i * 0.15 + 0.3);
      o.connect(g);
      g.gain.setValueAtTime(0.25 * this.volume, t + i * 0.15);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.15 + 0.3);
      o.start(t + i * 0.15); o.stop(t + i * 0.15 + 0.3);
    }
  }

  _victory() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [400, 500, 600, 800];
    notes.forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      const g = this._gain(0.25);
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(g);
      g.gain.setValueAtTime(0.25 * this.volume, t + i * 0.15);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.15 + 0.3);
      o.start(t + i * 0.15); o.stop(t + i * 0.15 + 0.3);
    });
  }

  _defeat() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [400, 350, 300, 200];
    notes.forEach((f, i) => {
      const o = this.ctx!.createOscillator();
      const g = this._gain(0.25);
      o.type = 'triangle';
      o.frequency.value = f;
      o.connect(g);
      g.gain.setValueAtTime(0.25 * this.volume, t + i * 0.2);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.2 + 0.4);
      o.start(t + i * 0.2); o.stop(t + i * 0.2 + 0.4);
    });
  }

  _parry() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // High metallic clang
    const o1 = this.ctx.createOscillator();
    const g1 = this._gain(0.4);
    o1.type = 'square';
    o1.frequency.setValueAtTime(1200, t);
    o1.frequency.exponentialRampToValueAtTime(600, t + 0.08);
    o1.connect(g1);
    g1.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o1.start(t); o1.stop(t + 0.12);
    // Metallic ring
    const o2 = this.ctx.createOscillator();
    const g2 = this._gain(0.25);
    o2.type = 'sine';
    o2.frequency.setValueAtTime(2000, t);
    o2.frequency.exponentialRampToValueAtTime(1500, t + 0.15);
    o2.connect(g2);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o2.start(t); o2.stop(t + 0.2);
    // Bright noise burst
    const noise = this._createNoise(0.04);
    const ng = this._gain(0.3);
    noise.connect(ng);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  }

  _wallBounce() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Low thud
    const o = this.ctx.createOscillator();
    const g = this._gain(0.35);
    o.type = 'sine';
    o.frequency.setValueAtTime(100, t);
    o.frequency.exponentialRampToValueAtTime(35, t + 0.15);
    o.connect(g);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    o.start(t); o.stop(t + 0.18);
    // Impact noise
    const noise = this._createNoise(0.08);
    const ng = this._gain(0.25);
    noise.connect(ng);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  }

  _menuSelect() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this._gain(0.2);
    o.type = 'sine';
    o.frequency.setValueAtTime(500, t);
    o.frequency.setValueAtTime(700, t + 0.05);
    o.connect(g);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.start(t); o.stop(t + 0.1);
  }

  _fire() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const g = this._gain(0.3);
    const noise = this._createNoise(0.4);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, t);
    filter.frequency.exponentialRampToValueAtTime(200, t + 0.4);
    noise.connect(filter);
    filter.connect(g);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
  }

  _ice() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this._gain(0.25);
    o.type = 'sine';
    o.frequency.setValueAtTime(1500, t);
    o.frequency.exponentialRampToValueAtTime(2500, t + 0.1);
    o.connect(g);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.start(t); o.stop(t + 0.2);
    const noise = this._createNoise(0.1);
    const ng = this._gain(0.2);
    noise.connect(ng);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  }

  _thunder() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const g = this._gain(0.5);
    const noise = this._createNoise(0.6);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(100, t);
    noise.connect(filter);
    filter.connect(g);
    g.gain.setValueAtTime(0.5 * this.volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    // Crack
    const o = this.ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(50, t);
    o.connect(g);
    o.start(t); o.stop(t + 0.1);
  }

  _heal() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this._gain(0.25);
    o.type = 'sine';
    o.frequency.setValueAtTime(400, t);
    o.frequency.exponentialRampToValueAtTime(800, t + 0.3);
    o.connect(g);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    o.start(t); o.stop(t + 0.4);
  }

  _createNoise(duration: number) {
    if (!this.ctx) throw new Error('AudioContext not initialized');
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * duration);
    const buffer = this.ctx.createBuffer(1, len, sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.start();
    src.stop(this.ctx.currentTime + duration);
    return src;
  }
}
