// ── Touch Combat Controls ───────────────────────────────────────
// Virtual buttons for mobile: D-pad + attack buttons

export default class TouchControls {
  constructor(renderer, input) {
    this.renderer = renderer;
    this.input = input;
    this.visible = true;
    this.alpha = 0.35;

    this._registerButtons();
  }

  _registerButtons() {
    // These will be positioned in resize()
    this.input.registerButton('left', 0, 0, 0, 0);
    this.input.registerButton('right', 0, 0, 0, 0);
    this.input.registerButton('block', 0, 0, 0, 0);
    this.input.registerButton('dodge', 0, 0, 0, 0);

    this.input.registerButton('light', 0, 0, 0, 0);
    this.input.registerButton('heavy', 0, 0, 0, 0);
    this.input.registerButton('kick', 0, 0, 0, 0);
    this.input.registerButton('special', 0, 0, 0, 0);
    this.input.registerButton('grab', 0, 0, 0, 0);

    this.resize();
  }

  resize() {
    const W = this.renderer.W;
    const H = this.renderer.H;
    const s = this.renderer.scale;
    const btnSize = Math.max(48, 52 * s);
    const pad = 16;
    const bottomY = H - pad - btnSize;

    // Left side: movement
    const leftBase = pad;
    this.buttons = {
      left:  { x: leftBase, y: bottomY, w: btnSize, h: btnSize, label: '<', color: '#335566' },
      right: { x: leftBase + btnSize + 8, y: bottomY, w: btnSize, h: btnSize, label: '>', color: '#335566' },
      block: { x: leftBase, y: bottomY - btnSize - 8, w: btnSize, h: btnSize, label: 'BLK', color: '#336655' },
      dodge: { x: leftBase + btnSize + 8, y: bottomY - btnSize - 8, w: btnSize, h: btnSize, label: 'DGE', color: '#445566' },

      // Right side: attacks (3 columns x 2 rows)
      light:   { x: W - pad - btnSize * 3 - 16, y: bottomY, w: btnSize, h: btnSize, label: 'ATK', color: '#663322' },
      heavy:   { x: W - pad - btnSize * 2 - 8, y: bottomY, w: btnSize, h: btnSize, label: 'HVY', color: '#772222' },
      grab:    { x: W - pad - btnSize, y: bottomY, w: btnSize, h: btnSize, label: 'GRB', color: '#336644' },
      kick:    { x: W - pad - btnSize * 3 - 16, y: bottomY - btnSize - 8, w: btnSize, h: btnSize, label: 'KCK', color: '#664422' },
      special: { x: W - pad - btnSize * 2 - 8, y: bottomY - btnSize - 8, w: btnSize, h: btnSize, label: 'SP!', color: '#553366' },
    };

    // Update input hitboxes
    for (const [name, btn] of Object.entries(this.buttons)) {
      this.input.updateButton(name, btn.x, btn.y, btn.w, btn.h);
    }
  }

  draw() {
    if (!this.visible) return;
    const ctx = this.renderer.ctx;
    const s = this.renderer.scale;

    for (const [name, btn] of Object.entries(this.buttons)) {
      const isPressed = this.input.isButtonPressed(name);
      const alpha = isPressed ? 0.6 : this.alpha;

      // Button bg
      ctx.globalAlpha = alpha;
      ctx.fillStyle = btn.color;
      ctx.beginPath();
      ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 8);
      ctx.fill();

      // Border
      ctx.strokeStyle = isPressed ? '#ffffff' : '#888888';
      ctx.lineWidth = isPressed ? 2 : 1;
      ctx.stroke();

      // Label
      ctx.globalAlpha = isPressed ? 0.9 : 0.6;
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.max(10, 11 * s)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2);
    }
    ctx.globalAlpha = 1;
  }
}
