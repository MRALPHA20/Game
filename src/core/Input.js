// ── Input Manager — Touch + Keyboard ────────────────────────────

export default class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = {};
    this.keysJustPressed = {};
    this.touches = {};
    this.taps = [];      // [{x, y, time}]
    this.swipes = [];    // [{dx, dy, speed, time}]

    // Buttons (for virtual controls)
    this.buttons = {};   // name → { x, y, w, h, pressed, justPressed }

    // Keyboard
    window.addEventListener('keydown', (e) => {
      if (!this.keys[e.code]) this.keysJustPressed[e.code] = true;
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
  }

  registerButton(name, x, y, w, h) {
    this.buttons[name] = { x, y, w, h, pressed: false, justPressed: false };
  }

  updateButton(name, x, y, w, h) {
    if (this.buttons[name]) {
      Object.assign(this.buttons[name], { x, y, w, h });
    }
  }

  isKeyDown(code) { return !!this.keys[code]; }
  isKeyJustPressed(code) { return !!this.keysJustPressed[code]; }
  isButtonPressed(name) { return this.buttons[name]?.pressed; }
  isButtonJustPressed(name) { return this.buttons[name]?.justPressed; }

  endFrame() {
    this.keysJustPressed = {};
    this.taps = [];
    this.swipes = [];
    Object.values(this.buttons).forEach(b => b.justPressed = false);
  }

  _onTouchStart(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      this.touches[t.identifier] = {
        startX: t.clientX, startY: t.clientY,
        x: t.clientX, y: t.clientY,
        startTime: Date.now(),
      };
      this._checkButtonPress(t.clientX, t.clientY, true);
    }
  }

  _onTouchMove(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (this.touches[t.identifier]) {
        this.touches[t.identifier].x = t.clientX;
        this.touches[t.identifier].y = t.clientY;
      }
    }
  }

  _onTouchEnd(e) {
    e.preventDefault();
    for (const t of e.changedTouches) {
      const touch = this.touches[t.identifier];
      if (touch) {
        const dx = t.clientX - touch.startX;
        const dy = t.clientY - touch.startY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const elapsed = Date.now() - touch.startTime;

        if (dist < 15 && elapsed < 300) {
          this.taps.push({ x: t.clientX, y: t.clientY, time: Date.now() });
        } else if (dist > 30 && elapsed < 500) {
          const speed = dist / elapsed;
          this.swipes.push({ dx, dy, speed, time: Date.now() });
        }

        this._checkButtonPress(t.clientX, t.clientY, false);
        delete this.touches[t.identifier];
      }
    }
  }

  _onMouseDown(e) {
    this.touches['mouse'] = {
      startX: e.clientX, startY: e.clientY,
      x: e.clientX, y: e.clientY,
      startTime: Date.now(),
    };
    this._checkButtonPress(e.clientX, e.clientY, true);
  }

  _onMouseUp(e) {
    const touch = this.touches['mouse'];
    if (touch) {
      const dx = e.clientX - touch.startX;
      const dy = e.clientY - touch.startY;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 15) {
        this.taps.push({ x: e.clientX, y: e.clientY, time: Date.now() });
      }
    }
    this._checkButtonPress(e.clientX, e.clientY, false);
    delete this.touches['mouse'];
  }

  _onMouseMove(e) {
    if (this.touches['mouse']) {
      this.touches['mouse'].x = e.clientX;
      this.touches['mouse'].y = e.clientY;
    }
  }

  _checkButtonPress(x, y, isDown) {
    Object.values(this.buttons).forEach(b => {
      const inside = x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
      if (isDown && inside) {
        if (!b.pressed) b.justPressed = true;
        b.pressed = true;
      } else if (!isDown) {
        b.pressed = false;
      }
    });
  }

  // Tap detection for specific region
  getTapInRegion(x, y, w, h) {
    return this.taps.find(t => t.x >= x && t.x <= x + w && t.y >= y && t.y <= y + h);
  }
}
