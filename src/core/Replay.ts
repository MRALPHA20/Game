// ── Deterministic Replay System ─────────────────────────────────
// Records Input events + the seed used for Math.random overrides, so
// a playthrough can be exported and later re-run frame-for-frame for
// bug reports or combo showcases.
//
// Usage:
//   import replay from '../core/Replay.js';
//   replay.start(seed);                      // begin recording
//   replay.recordKey('KeyJ');                // per-event
//   const json = replay.export();            // stop + dump
//   replay.loadAndPlay(json, game);          // replay
//
// Math.random() is redirected to a mulberry32 PRNG while a replay is
// either recording or playing. That's enough to make AI decisions,
// crits, particle spawns, and anything else using Math.random
// deterministic across runs.

// mulberry32 — compact, fast, good enough for games.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface ReplayEvent {
  frame: number;
  type: string;
  code?: string;
  x?: number;
  y?: number;
}

class Replay {
  mode: 'off' | 'recording' | 'playing';
  seed: number;
  events: ReplayEvent[];
  frame: number;
  _nativeRandom: (() => number) | null;
  _prng: (() => number) | null;
  _playbackIdx: number;
  _game: any;

  constructor() {
    this.mode = 'off'; // 'off' | 'recording' | 'playing'
    this.seed = 0;
    this.events = []; // [{ frame, type, code }]
    this.frame = 0;
    this._nativeRandom = null;
    this._prng = null;
    this._playbackIdx = 0;
  }

  // ── Recording ──
  start(seed: number = (Date.now() & 0xffffffff)) {
    this.mode = 'recording';
    this.seed = seed >>> 0;
    this.events = [];
    this.frame = 0;
    this._installPRNG(this.seed);
  }

  stop() {
    this.mode = 'off';
    this._restoreRandom();
  }

  tick() {
    // Called once per game frame from the main loop.
    if (this.mode !== 'off') this.frame++;
    if (this.mode === 'playing') this._dispatchPlaybackEvents();
  }

  recordKey(code: string) {
    if (this.mode !== 'recording') return;
    this.events.push({ frame: this.frame, type: 'key', code });
  }

  recordTap(x: number, y: number) {
    if (this.mode !== 'recording') return;
    this.events.push({ frame: this.frame, type: 'tap', x, y });
  }

  export() {
    return JSON.stringify({
      version: 1,
      seed: this.seed,
      frames: this.frame,
      events: this.events,
    });
  }

  // ── Playback ──
  loadAndPlay(jsonOrObj: string | any, game: any) {
    const data = typeof jsonOrObj === 'string' ? JSON.parse(jsonOrObj) : jsonOrObj;
    this.mode = 'playing';
    this.seed = data.seed >>> 0;
    this.events = data.events || [];
    this.frame = 0;
    this._playbackIdx = 0;
    this._installPRNG(this.seed);
    this._game = game;
  }

  _dispatchPlaybackEvents() {
    while (this._playbackIdx < this.events.length && (this.events[this._playbackIdx].frame <= this.frame)) {
      const evt = this.events[this._playbackIdx++];
      if (!this._game) continue;
      const input = this._game.input;
      if (!input) continue;
      if (evt.type === 'key') {
        const code = evt.code as string;
        input.keys[code] = true;
        input.keysJustPressed[code] = true;
        input.bufferInput('replay', code);
        // Auto-release after one frame — replays record presses not holds
        // (hold-heavy actions should use multiple recordKey calls).
        setTimeout(() => { if (input.keys) input.keys[code] = false; }, 32);
      } else if (evt.type === 'tap') {
        input.taps.push({ x: evt.x, y: evt.y, time: Date.now() });
      }
    }
    if (this._playbackIdx >= this.events.length && this.mode === 'playing') {
      // Playback complete — keep PRNG in place so the fight resolves
      // deterministically to its recorded end state.
    }
  }

  // ── PRNG override ──
  _installPRNG(seed: number) {
    if (this._nativeRandom) return; // already installed
    this._nativeRandom = Math.random;
    this._prng = mulberry32(seed);
    Math.random = () => (this._prng as (() => number))();
  }

  _restoreRandom() {
    if (this._nativeRandom) {
      Math.random = this._nativeRandom;
      this._nativeRandom = null;
      this._prng = null;
    }
  }
}

const replay = new Replay();
export default replay;
export { mulberry32 };
