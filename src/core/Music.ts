// ── Procedural Background Music Engine ──────────────────────────
// Generates ambient/atmospheric music using Web Audio API.
// Different moods: menu (calm), fight (intense), boss (epic), victory, defeat

export default class Music {
  ctx: AudioContext | null;
  enabled: boolean;
  volume: number;
  currentMood: string | null;
  nodes: (OscillatorNode | AudioBufferSourceNode)[];
  masterGain: GainNode | null;
  playing: boolean;
  beatTimer: number;
  beat: number;
  bpm: number;
  key: number;
  scale: number[];

  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.25;
    this.currentMood = null;
    this.nodes = [];      // Active audio nodes for cleanup
    this.masterGain = null;
    this.playing = false;
    this.beatTimer = 0;
    this.beat = 0;
    this.bpm = 80;
    this.key = 0;         // Root note in semitones from A4
    this.scale = [0, 2, 3, 5, 7, 8, 10]; // Minor scale intervals
  }

  init(audioCtx: AudioContext) {
    this.ctx = audioCtx;
    if (!this.ctx) return;
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.volume;
    this.masterGain.connect(this.ctx.destination);
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.masterGain) this.masterGain.gain.value = v;
  }

  // ── Start a mood ──

  play(mood: string) {
    if (!this.ctx || this.currentMood === mood) return;
    this.stop();
    this.currentMood = mood;
    this.playing = true;
    this.beat = 0;

    switch (mood) {
      case 'menu': this.bpm = 60; this.key = 0; break;
      case 'fight': this.bpm = 100; this.key = -5; break;
      case 'boss': this.bpm = 120; this.key = -7; break;
      case 'arena': this.bpm = 110; this.key = -3; break;
      case 'victory': this.bpm = 90; this.key = 5; break;
      default: this.bpm = 70; this.key = 0;
    }
  }

  stop() {
    this.playing = false;
    this.currentMood = null;
    this.nodes.forEach(n => {
      try { (n as any).stop?.(); n.disconnect?.(); } catch {}
    });
    this.nodes = [];
  }

  // ── Called from game loop each frame ──

  update(dt: number) {
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') return;

    this.beatTimer += dt;
    const beatInterval = 60000 / this.bpm;

    if (this.beatTimer >= beatInterval) {
      this.beatTimer -= beatInterval;
      this._playBeat();
      this.beat++;
    }
  }

  // ── Generate one beat of music ──

  _playBeat() {
    if (!this.ctx) return;
    const mood = this.currentMood;
    const t = this.ctx.currentTime;
    const beatInBar = this.beat % 8;

    // ── Bass drone (every bar) ──
    if (beatInBar === 0) {
      this._playNote(this._freq(0), 'sine', 0.15, t, 2.0, -24);
    }

    // ── Chord pad (every 2 beats) ──
    if (beatInBar % 2 === 0) {
      const chordDeg = [0, 3, 5, 3][Math.floor(beatInBar / 2)];
      this._playNote(this._freq(chordDeg), 'triangle', 0.06, t, 1.2, -12);
      this._playNote(this._freq(chordDeg + 2), 'triangle', 0.04, t, 1.2, -12);
    }

    // ── Melody (mood-dependent) ──
    if (mood === 'menu') {
      this._menuMelody(t, beatInBar);
    } else if (mood === 'fight' || mood === 'arena') {
      this._fightMelody(t, beatInBar);
    } else if (mood === 'boss') {
      this._bossMelody(t, beatInBar);
    }

    // ── Sub-Melody / Reverb Layer ──
    if (mood !== 'victory') {
      const delay = 60 / this.bpm / 2;
      if (Math.random() > 0.7) {
        this._playNote(this._freq(7), 'sine', 0.02, t + delay, 1.5, -12);
      }
    }

    // ── Percussion (fight/boss/arena only) ──
    if (mood !== 'menu' && mood !== 'victory') {
      this._percussion(t, beatInBar);
    }
  }

  _menuMelody(t: number, beat: number) {
    // Sparse, contemplative notes
    if (beat === 0 || beat === 4) {
      const deg = [0, 4, 7, 5, 3, 7, 5, 2][this.beat % 8];
      this._playNote(this._freq(deg), 'sine', 0.08, t, 0.8, 0);
    }
    if (beat === 2 || beat === 6) {
      if (Math.random() > 0.4) {
        const deg = [7, 5, 3, 2][Math.floor(Math.random() * 4)];
        this._playNote(this._freq(deg), 'sine', 0.05, t + 0.1, 0.5, 0);
      }
    }
  }

  _fightMelody(t: number, beat: number) {
    // Aggressive, rhythmic
    if (beat % 2 === 0) {
      const patterns = [
        [0, 3, 5, 7], [0, 2, 5, 7], [0, 3, 7, 10], [0, 5, 7, 3]
      ];
      const pattern = patterns[Math.floor(this.beat / 8) % patterns.length];
      const deg = pattern[Math.floor(beat / 2)];
      this._playNote(this._freq(deg), 'sawtooth', 0.06, t, 0.25, 0);
    }
    // Offbeat accents
    if (beat % 2 === 1 && Math.random() > 0.5) {
      const deg = [5, 7, 10, 12][Math.floor(Math.random() * 4)];
      this._playNote(this._freq(deg), 'square', 0.03, t, 0.15, 0);
    }
  }

  _bossMelody(t: number, beat: number) {
    // Heavy, dark, intense
    const patterns = [
      [0, 0, 3, 5, 7, 7, 5, 3],
      [0, 0, 5, 7, 8, 8, 7, 5],
    ];
    const pattern = patterns[Math.floor(this.beat / 8) % patterns.length];
    const deg = pattern[beat];
    this._playNote(this._freq(deg), 'sawtooth', 0.07, t, 0.2, -12);

    if (beat === 0 || beat === 4) {
      this._playNote(this._freq(0), 'square', 0.1, t, 0.4, -24);
    }
  }

  _percussion(t: number, beat: number) {
    // Kick on beats 0 and 4
    if (beat === 0 || beat === 4) {
      this._kick(t, 0.15);
    }
    // Snare on beats 2 and 6
    if (beat === 2 || beat === 6) {
      this._snare(t, 0.1);
    }
    // Hi-hat on every beat
    this._hihat(t, 0.04);
    // Offbeat hi-hat (fight intensity)
    if (this.currentMood === 'boss' || this.currentMood === 'arena') {
      const offbeat = 60 / this.bpm / 2;
      this._hihat(t + offbeat, 0.02);
    }
  }

  // ── Sound generators ──

  _freq(scaleDegree: number) {
    const octave = Math.floor(scaleDegree / 7);
    const degree = ((scaleDegree % 7) + 7) % 7;
    const semitone = this.scale[degree] + octave * 12 + this.key;
    return 440 * Math.pow(2, semitone / 12);
  }

  _playNote(freq: number, type: OscillatorType, vol: number, time: number, duration: number, octaveShift: number = 0) {
    if (!this.ctx || !this.masterGain) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq * Math.pow(2, octaveShift / 12);
      gain.gain.setValueAtTime(vol * this.volume, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + duration);
      this.nodes.push(osc);
      // Auto-cleanup
      osc.onended = () => {
        const idx = this.nodes.indexOf(osc);
        if (idx !== -1) this.nodes.splice(idx, 1);
        gain.disconnect();
      };
    } catch {}
  }

  _kick(time: number, vol: number) {
    if (!this.ctx || !this.masterGain) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, time);
      osc.frequency.exponentialRampToValueAtTime(30, time + 0.12);
      gain.gain.setValueAtTime(vol * this.volume, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.15);
      this.nodes.push(osc);
      osc.onended = () => {
        const idx = this.nodes.indexOf(osc);
        if (idx !== -1) this.nodes.splice(idx, 1);
        gain.disconnect();
      };
    } catch {}
  }

  _snare(time: number, vol: number) {
    if (!this.ctx || !this.masterGain) return;
    try {
      const bufferSize = this.ctx.sampleRate * 0.08;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      src.buffer = buffer;
      gain.gain.setValueAtTime(vol * this.volume, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
      src.connect(gain);
      gain.connect(this.masterGain);
      src.start(time);
      src.stop(time + 0.1);
      this.nodes.push(src);
      src.onended = () => {
        const idx = this.nodes.indexOf(src);
        if (idx !== -1) this.nodes.splice(idx, 1);
        gain.disconnect();
      };
    } catch {}
  }

  _hihat(time: number, vol: number) {
    if (!this.ctx || !this.masterGain) return;
    try {
      const bufferSize = this.ctx.sampleRate * 0.03;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize) * 0.5;
      const src = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 8000;
      src.buffer = buffer;
      gain.gain.setValueAtTime(vol * this.volume, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(time);
      src.stop(time + 0.04);
      this.nodes.push(src);
      src.onended = () => {
        const idx = this.nodes.indexOf(src);
        if (idx !== -1) this.nodes.splice(idx, 1);
        gain.disconnect();
        filter.disconnect();
      };
    } catch {}
  }
}
