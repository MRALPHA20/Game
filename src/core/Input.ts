// ── Input Manager — Touch + Keyboard ────────────────────────────

import replay from './Replay.js';
import Renderer from './Renderer.js';

export interface TouchInfo {
  startX: number;
  startY: number;
  x: number;
  y: number;
  startTime: number;
}

export interface TapInfo {
  x: number;
  y: number;
  time: number;
}

export interface SwipeInfo {
  dx: number;
  dy: number;
  speed: number;
  time: number;
}

export interface ButtonInfo {
  x: number;
  y: number;
  w: number;
  h: number;
  pressed: boolean;
  justPressed: boolean;
  activeTouches: Set<number | string>;
  pressStart: number;
  lastPressTime: number;
  lastReleaseTime: number;
  doubleTapPending: boolean;
}

export interface InputEvent {
  type: string;
  code: string;
  time: number;
}

export interface HistoryEvent {
  t: number;
  kind: string;
  label: string;
}

export default class Input {
  canvas: HTMLCanvasElement;
  renderer: Renderer | null;
  keys: Record<string, boolean>;
  keysJustPressed: Record<string, boolean>;
  touches: Record<number | string, TouchInfo>;
  taps: TapInfo[];
  swipes: SwipeInfo[];
  buttons: Record<string, ButtonInfo>;
  buffer: InputEvent[];
  bufferTime: number;
  isDraggingActive: boolean;
  dragDeltaX: number;
  dragDeltaY: number;
  wheelDeltaY: number;
  lastTouchX: number;
  lastTouchY: number;
  mouseX: number;
  mouseY: number;
  vibrationEnabled: boolean;
  history: HistoryEvent[];
  historyMax: number;
  defaultKeyMap: Record<string, string>;
  keyMap: Record<string, string>;
  _captureAction: string | null;
  _captureCallback: ((code: string) => void) | null;
  gamepads: Record<number, Gamepad>;

  constructor(canvas: HTMLCanvasElement, renderer: Renderer | null = null) {
    this.canvas = canvas;
    this.renderer = renderer; // optional; used to derive viewport-aware pad
    this.keys = {};
    this.keysJustPressed = {};
    this.touches = {};
    this.taps = [];      // [{x, y, time}]
    this.swipes = [];    // [{dx, dy, speed, time}]

    // Buttons (for virtual controls)
    this.buttons = {};   // name → { x, y, w, h, pressed, justPressed, activeTouches: Set }

    // Input Buffer
    this.buffer = [];    // [{ type, code, time }]
    this.bufferTime = 200; // 200ms window

    // Dragging & Scrolling
    this.isDraggingActive = false;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    this.wheelDeltaY = 0;
    this.lastTouchX = 0;
    this.lastTouchY = 0;

    // Mouse Tracking
    this.mouseX = 0;
    this.mouseY = 0;

    // Haptic feedback — respects save.settings.vibration (set via setVibration)
    this.vibrationEnabled = true;

    // Ring buffer of the most recent input events (for telemetry overlay).
    this.history = []; // [{ t, kind, label }]
    this.historyMax = 10;

    // ── Action / keybind layer ──
    // Scenes can query isActionDown('jump') instead of isKeyDown('KeyW'),
    // which lets the user remap keys via SettingsScene without touching
    // per-scene code. Every action maps to a single key code today.
    this.defaultKeyMap = {
      moveLeft:  'KeyA',
      moveRight: 'KeyD',
      jump:      'KeyW',
      block:     'KeyS',
      dodge:     'Space',
      light:     'KeyJ',
      heavy:     'KeyK',
      kick:      'KeyL',
      special1:  'Digit1',
      special2:  'Digit2',
      special3:  'Digit3',
    };
    this.keyMap = { ...this.defaultKeyMap };
    // Any call site currently capturing keys for rebind
    this._captureAction = null;
    this._captureCallback = null;

    // Gamepad
    this.gamepads = {};
    window.addEventListener('gamepadconnected', (e: any) => {
      if (import.meta.env?.DEV) console.log('[Input] Gamepad connected:', e.gamepad.id);
      this.gamepads[e.gamepad.index] = e.gamepad;
    });
    window.addEventListener('gamepaddisconnected', (e: any) => {
      if (import.meta.env?.DEV) console.log('[Input] Gamepad disconnected');
      delete this.gamepads[e.gamepad.index];
    });

    // Keyboard
    window.addEventListener('keydown', (e) => {
      // If a scene is capturing a new binding, intercept this key press.
      if (this._captureAction && this._captureCallback) {
        const action = this._captureAction;
        const cb = this._captureCallback;
        this._captureAction = null;
        this._captureCallback = null;
        if (e.code !== 'Escape') {
          this.keyMap[action] = e.code;
        }
        cb(e.code);
        e.preventDefault();
        return;
      }
      if (!this.keys[e.code]) {
        this.keysJustPressed[e.code] = true;
        this.bufferInput('key', e.code);
        replay.recordKey(e.code);
      }
      this.keys[e.code] = true;
      e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Touch
    canvas.addEventListener('touchstart', (e) => this._onTouchStart(e), { passive: false });
    canvas.addEventListener('touchmove', (e) => this._onTouchMove(e), { passive: false });
    canvas.addEventListener('touchend', (e) => this._onTouchEnd(e), { passive: false });

    // Mouse (for desktop testing)
    canvas.addEventListener('mousedown', (e) => this._onMouseDown(e));
    canvas.addEventListener('mouseup', (e) => this._onMouseUp(e));
    canvas.addEventListener('mousemove', (e) => this._onMouseMove(e));
    canvas.addEventListener('wheel', (e) => {
      this.wheelDeltaY = e.deltaY;
      e.preventDefault();
    }, { passive: false });
  }

  registerButton(name: string, x: number, y: number, w: number, h: number) {
    this.buttons[name] = {
      x, y, w, h,
      pressed: false,
      justPressed: false,
      activeTouches: new Set(),
      pressStart: 0,       // ms timestamp the button became pressed
      lastPressTime: 0,    // ms timestamp of previous press (for double-tap)
      lastReleaseTime: 0,  // ms timestamp of the previous release
      doubleTapPending: false,
    };
  }

  updateButton(name: string, x: number, y: number, w: number, h: number) {
    if (this.buttons[name]) {
      Object.assign(this.buttons[name], { x, y, w, h });
    }
  }

  isKeyDown(code: string) { return !!this.keys[code]; }
  isKeyJustPressed(code: string) { return !!this.keysJustPressed[code]; }
  isButtonPressed(name: string) { return this.buttons[name]?.pressed; }
  isButtonJustPressed(name: string) { return this.buttons[name]?.justPressed; }
  isDragging() { return this.isDraggingActive; }

  // ── Advanced button helpers (for minimal/Brawlhalla-style controls) ──
  // How long the button has been held in milliseconds (0 when not pressed).
  buttonHoldMs(name: string) {
    const b = this.buttons[name];
    if (!b || !b.pressed) return 0;
    return Date.now() - b.pressStart;
  }
  // True on the frame a double-tap is detected (two presses within window).
  isButtonDoubleTap(name: string, windowMs = 280) {
    const b = this.buttons[name];
    if (!b || !b.justPressed) return false;
    return (b.pressStart - b.lastPressTime) <= windowMs && b.lastPressTime > 0;
  }
  // Consumes the double-tap flag so the caller can fire once and not again.
  consumeButtonDoubleTap(name: string, windowMs = 280) {
    if (!this.isButtonDoubleTap(name, windowMs)) return false;
    const b = this.buttons[name];
    if (b) b.lastPressTime = 0; // reset so next press isn't mis-detected
    return true;
  }

  // ── Action / keybind helpers ──
  isActionDown(action: string) {
    const code = this.keyMap[action];
    return code ? !!this.keys[code] : false;
  }

  isActionJustPressed(action: string) {
    const code = this.keyMap[action];
    return code ? !!this.keysJustPressed[code] : false;
  }

  consumeAction(action: string) {
    const code = this.keyMap[action];
    return code ? this.consumeBuffer(code) : false;
  }

  loadKeybinds(bindings: any) {
    if (!bindings || typeof bindings !== 'object') return;
    for (const [action, code] of Object.entries(bindings)) {
      if (action in this.defaultKeyMap && typeof code === 'string') {
        this.keyMap[action] = code;
      }
    }
  }

  resetKeybinds() {
    this.keyMap = { ...this.defaultKeyMap };
  }

  // Ask Input to listen for the next key press and bind it to `action`.
  // Escape cancels the capture.
  beginKeyCapture(action: string, onDone: (code: string) => void) {
    this._captureAction = action;
    this._captureCallback = onDone;
  }

  isCapturingKey() {
    return !!this._captureAction;
  }

  poll() {
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of gamepads) {
      if (!gp) continue;

      // ── Buttons ──
      const map: Record<number, string> = {
        0: 'Space',    // A
        1: 'KeyK',     // B
        2: 'KeyJ',     // X
        3: 'Digit1',   // Y
        4: 'KeyR',     // LB (Block)
        5: 'Space',    // RB (Dodge - often same as jump or special)
        8: 'Escape',   // Select/Back
        9: 'Escape',   // Start
        12: 'ArrowUp',
        13: 'ArrowDown',
        14: 'ArrowLeft',
        15: 'ArrowRight',
      };

      for (const [idxStr, code] of Object.entries(map)) {
        const idx = parseInt(idxStr);
        const btn = gp.buttons[idx];
        if (btn && btn.pressed) {
          if (!this.keys[code]) {
            this.keysJustPressed[code] = true;
            this.bufferInput('gamepad', code);
          }
          this.keys[code] = true;
        } else if (btn && !btn.pressed && this.keys[code]) {
          this.keys[code] = false; 
        }
      }

      // ── Axes (Sticks) ──
      const threshold = 0.5;
      if (gp.axes[0] < -threshold) this.keys['ArrowLeft'] = true;
      else if (gp.axes[0] > threshold) this.keys['ArrowRight'] = true;
      
      if (gp.axes[1] < -threshold) this.keys['ArrowUp'] = true;
      else if (gp.axes[1] > threshold) this.keys['ArrowDown'] = true;
    }
  }

  endFrame() {
    this.keysJustPressed = {};
    this.taps = [];
    this.swipes = [];
    this.wheelDeltaY = 0;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    Object.values(this.buttons).forEach(b => b.justPressed = false);
    
    // Clear old buffered inputs
    const now = Date.now();
    this.buffer = this.buffer.filter(b => now - b.time < this.bufferTime);
  }

  _onTouchStart(e: TouchEvent) {
    e.preventDefault();
    this.isDraggingActive = true;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    this.lastTouchX = e.touches[0].clientX;
    this.lastTouchY = e.touches[0].clientY;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      this.touches[t.identifier] = {
        startX: t.clientX, startY: t.clientY,
        x: t.clientX, y: t.clientY,
        startTime: Date.now(),
      };
      this._checkButtonPress(t.clientX, t.clientY, true, t.identifier);
    }
  }

  _onTouchMove(e: TouchEvent) {
    e.preventDefault();
    if (this.isDraggingActive) {
      this.dragDeltaX = e.touches[0].clientX - this.lastTouchX;
      this.dragDeltaY = e.touches[0].clientY - this.lastTouchY;
      this.lastTouchX = e.touches[0].clientX;
      this.lastTouchY = e.touches[0].clientY;
    }

    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      const touch = this.touches[t.identifier];
      if (touch) {
        touch.x = t.clientX;
        touch.y = t.clientY;
        this._checkButtonPress(t.clientX, t.clientY, true, t.identifier);
      }
    }
  }

  _onTouchEnd(e: TouchEvent) {
    e.preventDefault();
    if (e.touches.length === 0) {
      this.isDraggingActive = false;
    }

    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      const touch = this.touches[t.identifier];
      if (touch) {
        const dx = t.clientX - touch.startX;
        const dy = t.clientY - touch.startY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const elapsed = Date.now() - touch.startTime;

        if (dist < 15 && elapsed < 300) {
          this.taps.push({ x: t.clientX, y: t.clientY, time: Date.now() });
          replay.recordTap(t.clientX, t.clientY);
        } else if (dist > 30 && elapsed < 500) {
          const speed = dist / elapsed;
          this.swipes.push({ dx, dy, speed, time: Date.now() });
        }

        this._checkButtonPress(t.clientX, t.clientY, false, t.identifier);
        delete this.touches[t.identifier];
      }
    }
  }

  _onMouseDown(e: MouseEvent) {
    this.isDraggingActive = true;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    this.lastTouchX = e.clientX;
    this.lastTouchY = e.clientY;

    this.touches['mouse'] = {
      startX: e.clientX, startY: e.clientY,
      x: e.clientX, y: e.clientY,
      startTime: Date.now(),
    };
    this._checkButtonPress(e.clientX, e.clientY, true, 'mouse');
  }

  _onMouseUp(e: MouseEvent) {
    this.isDraggingActive = false;

    const touch = this.touches['mouse'];
    if (touch) {
      const dx = e.clientX - touch.startX;
      const dy = e.clientY - touch.startY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 15) {
        this.taps.push({ x: e.clientX, y: e.clientY, time: Date.now() });
        replay.recordTap(e.clientX, e.clientY);
      }
    }
    this._checkButtonPress(e.clientX, e.clientY, false, 'mouse');
    delete this.touches['mouse'];
  }

  _onMouseMove(e: MouseEvent) {
    this.mouseX = e.clientX;
    this.mouseY = e.clientY;

    if (this.isDraggingActive) {
      this.dragDeltaX = e.clientX - this.lastTouchX;
      this.dragDeltaY = e.clientY - this.lastTouchY;
      this.lastTouchX = e.clientX;
      this.lastTouchY = e.clientY;
    }

    if (this.touches['mouse']) {
      this.touches['mouse'].x = e.clientX;
      this.touches['mouse'].y = e.clientY;
      this._checkButtonPress(e.clientX, e.clientY, true, 'mouse');
    }
  }


  _checkButtonPress(x: number, y: number, isDown: boolean, touchId: number | string) {
    const now = Date.now();
    for (const [name, b] of Object.entries(this.buttons)) {
      const inside = x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
      if (isDown && inside) {
        if (!b.activeTouches.has(touchId)) {
          if (b.activeTouches.size === 0) {
            b.justPressed = true;
            b.lastPressTime = b.pressStart;
            b.pressStart = now;
            this.bufferInput('button', `button_${name}`);
          }
          b.activeTouches.add(touchId);
          b.pressed = true;
        }
      } else {
        if (b.activeTouches.has(touchId)) {
          b.activeTouches.delete(touchId);
          if (b.activeTouches.size === 0) {
            b.pressed = false;
            b.lastReleaseTime = now;
          }
        }
      }
    }
  }

  // Tap detection for specific region
  getTapInRegion(x: number, y: number, w: number, h: number) {
    return this.taps.find(t => t.x >= x && t.x <= x + w && t.y >= y && t.y <= y + h);
  }

  // Same as above but removes the tap so it's only handled once
  consumeTapInRegion(x: number, y: number, w: number, h: number) {
    const idx = this.taps.findIndex(t => t.x >= x && t.x <= x + w && t.y >= y && t.y <= y + h);
    if (idx !== -1) {
      return this.taps.splice(idx, 1)[0];
    }
    return null;
  }

  // Consumes a tap within the given region PLUS a viewport-aware pad on
  // every side. Small visual buttons remain reachable on tiny phones
  // without making desktop hit targets feel sticky. Also fires a short
  // haptic vibration if available.
  //
  // - On a 320px-wide phone the min pad becomes 0.06 * 320 ≈ 19 px.
  // - On a 1920-wide desktop the min pad stays at the caller's default.
  consumeTapInRegionPadded(x: number, y: number, w: number, h: number, pad = 8, vibrateMs = 10) {
    let p = pad;
    if (this.renderer) {
      const minDim = Math.min(this.renderer.W || 0, this.renderer.H || 0);
      if (minDim > 0) {
        // Target ~44 px total button height on the smallest dimension.
        const auto = Math.max(0, (minDim * 0.06 - Math.min(w, h)) / 2);
        if (auto > p) p = auto;
      }
    }
    const tap = this.consumeTapInRegion(x - p, y - p, w + p * 2, h + p * 2);
    if (tap && vibrateMs) this.vibrate(vibrateMs);
    return tap;
  }

  // Convenience: trigger vibration directly for non-tap events (e.g. hit feedback)
  vibrate(ms = 15) {
    if (!this.vibrationEnabled) return;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try { navigator.vibrate(ms); } catch { /* no-op */ }
    }
  }

  setVibration(enabled: boolean) {
    this.vibrationEnabled = !!enabled;
  }

  // Input Buffering
  bufferInput(type: string, code: string) {
    this.buffer.push({ type, code, time: Date.now() });
    // Also push to the telemetry ring buffer
    this.history.push({ t: Date.now(), kind: type, label: code });
    if (this.history.length > this.historyMax) this.history.shift();
  }

  consumeBuffer(code: string) {
    const idx = this.buffer.findIndex(b => b.code === code);
    if (idx !== -1) {
      this.buffer.splice(idx, 1);
      return true;
    }
    return false;
  }

  isMouseInRegion(x: number, y: number, w: number, h: number) {
    return this.mouseX >= x && this.mouseX <= x + w && this.mouseY >= y && this.mouseY <= y + h;
  }

  // True while a mouse button or touch is held down (used for hover/press UI feedback).
  isMouseDown() {
    return !!this.touches['mouse'] || Object.keys(this.touches).length > 0;
  }

  // Clear buffered taps/inputs — called when changing scenes to avoid stale clicks
  // leaking into the next scene's first frame.
  clearTransient() {
    this.taps = [];
    this.swipes = [];
    this.buffer = [];
    this.keysJustPressed = {};
    this.wheelDeltaY = 0;
    this.dragDeltaX = 0;
    this.dragDeltaY = 0;
    Object.values(this.buttons).forEach(b => { b.justPressed = false; });
  }
}
