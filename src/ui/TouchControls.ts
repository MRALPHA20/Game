// ── Touch Combat Controls ───────────────────────────────────────
// Two layouts, toggled via save.settings.controlLayout:
//
// 1. 'classic'  — the original 10-button grid (move, jump, block, dodge,
//                 light, heavy, kick, special1/2/3). Kept for players
//                 who prefer explicit buttons.
//
// 2. 'minimal'  — Brawlhalla-style 5-button layout:
//                   ←  →  ↑Jump           [ATK]  [SPC]
//                                         [DGE]
//                 The 3 right-side buttons carry every action via
//                 tap / hold / double-tap semantics, interpreted by
//                 FightScene (and other combat scenes):
//                   ATK tap          → light attack
//                   ATK double-tap   → kick
//                   ATK hold         → charge → release = heavy
//                   ATK while moving → directional light (handled by Fighter)
//                   DGE tap          → dodge roll
//                   DGE hold         → block stance
//                   SPC tap          → special[0]
//                   SPC double-tap   → special[1]
//                   SPC hold         → special[2]
// Combos emerge from chaining taps while Fighter.canCancel is open.

import { loadSave } from '../core/Save.js';
import Game from '../main.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';

export default class TouchControls {
  game: Game;
  renderer: Renderer;
  input: Input;
  visible: boolean;
  alpha: number;
  layout: 'classic' | 'minimal';
  buttonLayout: Record<string, { x: number; y: number; w: number; h: number; label: string; color: string; big?: boolean }> = {};
  specialLabels: string[] = [];
  _spcHeld: boolean = false;

  constructor(game: Game) {
    this.game = game;
    this.renderer = game.renderer;
    this.input = game.input;
    this.visible = true;
    this.alpha = 0.38;

    // Read player preference once — re-created when scene enters anyway.
    const save = loadSave();
    this.layout = (save?.settings?.controlLayout as 'classic' | 'minimal') || 'minimal';

    this._registerButtons();
  }

  _registerButtons() {
    // Every named button is always registered, even if hidden in minimal
    // mode, so keyboard + gamepad still work and scene code stays simple.
    const names = ['left', 'right', 'jump', 'block', 'dodge',
                   'light', 'heavy', 'kick',
                   'special1', 'special2', 'special3',
                   'attack', 'special', 'assist'];
    for (const n of names) this.input.registerButton(n, 0, 0, 0, 0);

    this.specialLabels = ['S1', 'S2', 'S3'];
    this.resize();
  }

  setSpecials(specialKeys: any) {
    this.specialLabels = (specialKeys || []).map((k: any) => {
      if (!k) return 'SPC';
      if (k.includes('Strike')) return 'DASH';
      if (k.includes('Kick')) return 'SPIN';
      if (k.includes('Wave')) return 'WAVE';
      if (k.includes('Web')) return 'WEB';
      if (k.includes('Batarang')) return 'BAT';
      if (k.includes('Shield')) return 'SHLD';
      if (k.includes('Gamma')) return 'SLAM';
      if (k.includes('Fireball')) return 'FIRE';
      if (k.includes('Ice')) return 'ICE';
      if (k.includes('Bolt')) return 'BOLT';
      if (k.includes('Water')) return 'WATR';
      if (k.includes('Rasengan')) return 'RSGN';
      if (k.includes('Teleport')) return 'TP';
      if (k.includes('Ultra')) return 'PLUS';
      if (k.includes('OnePunch')) return '1PCH';
      if (k.includes('Snap')) return 'SNAP';
      return 'SPC';
    });
    this.resize();
  }

  setLayout(layout: any) {
    if (layout !== 'classic' && layout !== 'minimal') return;
    this.layout = layout;
    this.resize();
  }

  resize() {
    const W = this.renderer.W;
    const H = this.renderer.H;
    const s = (this.renderer as any).scale;

    // Viewport-aware button sizing — min 56 px, scale with screen size.
    const base = Math.max(56, Math.min(W, H) * 0.13);
    const gap  = Math.max(10, base * 0.18);
    const pad  = Math.max(16, base * 0.3);
    const bottomY = H - pad - base;

    if (this.layout === 'minimal') {
      this._layoutMinimal(W, H, base, gap, pad, bottomY);
    } else {
      this._layoutClassic(W, H, base, gap, pad, bottomY);
    }

    for (const [name, btn] of Object.entries(this.buttonLayout)) {
      this.input.updateButton(name, btn.x, btn.y, btn.w, btn.h);
    }
  }

  _layoutMinimal(W: any, H: any, base: any, gap: any, pad: any, bottomY: any) {
    const leftBase = pad;
    // Left stack: ← → + jump above the gap between them
    this.buttonLayout = {
      left:  { x: leftBase,            y: bottomY,            w: base, h: base, label: '←',   color: '#2d4a5a' },
      right: { x: leftBase + base + gap, y: bottomY,          w: base, h: base, label: '→',   color: '#2d4a5a' },
      jump:  { x: leftBase + (base + gap) * 0.5, y: bottomY - base - gap, w: base, h: base, label: '↑',   color: '#3d5a6a' },

      // Right side triangle — 3 action buttons only.
      // ATK is largest/primary, SPC upper-right, DGE below ATK.
      attack:  { x: W - pad - base * 1.6,       y: bottomY,                     w: base * 1.6, h: base * 1.6, label: 'ATK', color: '#6a2a18', big: true },
      special: { x: W - pad - base * 1.6 - base - gap, y: bottomY - base * 0.5, w: base, h: base, label: (this as any).specialLabels[0] || 'SPC', color: '#4a2a6a' },
      dodge:   { x: W - pad - base * 1.6 - base - gap, y: bottomY + base * 0.6, w: base, h: base, label: 'DGE', color: '#3a5a4a' },
      assist:  { x: W - pad - base * 1.6 - base*2 - gap*2, y: bottomY, w: base*0.8, h: base*0.8, label: 'AST', color: '#2a4a6a' },
    };
  }

  _layoutClassic(W: any, H: any, base: any, gap: any, pad: any, bottomY: any) {
    const leftBase = pad;
    this.buttonLayout = {
      left:  { x: leftBase, y: bottomY, w: base, h: base, label: '←', color: '#335566' },
      right: { x: leftBase + base + gap, y: bottomY, w: base, h: base, label: '→', color: '#335566' },
      jump:  { x: leftBase + (base + gap) * 0.5, y: bottomY - base - gap, w: base, h: base, label: 'JMP', color: '#445566' },

      block: { x: leftBase + (base + gap) * 2.2, y: bottomY, w: base, h: base, label: 'BLK', color: '#336655' },
      dodge: { x: leftBase + (base + gap) * 2.2, y: bottomY - base - gap, w: base, h: base, label: 'DGE', color: '#445566' },

      light:    { x: W - pad - base * 3 - gap * 2, y: bottomY, w: base, h: base, label: 'LGT', color: '#663322' },
      heavy:    { x: W - pad - base * 2 - gap,     y: bottomY, w: base, h: base, label: 'HVY', color: '#772222' },
      kick:     { x: W - pad - base,               y: bottomY, w: base, h: base, label: 'KCK', color: '#664422' },

      special1: { x: W - pad - base * 3 - gap * 2, y: bottomY - base - gap, w: base, h: base, label: this.specialLabels[0] || 'S1', color: '#553366' },
      special2: { x: W - pad - base * 2 - gap,     y: bottomY - base - gap, w: base, h: base, label: this.specialLabels[1] || 'S2', color: '#553366' },
      special3: { x: W - pad - base,               y: bottomY - base - gap, w: base, h: base, label: this.specialLabels[2] || 'S3', color: '#553366' },
      assist:   { x: W - pad - base * 3 - gap * 2, y: bottomY - base * 2 - gap * 2, w: base, h: base, label: 'AST', color: '#2a4a6a' },
    };
  }

  // ── Semantic queries the scenes use ────────────────────────────
  getMovement() {
    if (this.input.isButtonPressed('left'))  return -1;
    if (this.input.isButtonPressed('right')) return 1;
    return 0;
  }

  // In minimal mode, BLOCK is a hold of the DODGE button (200+ ms).
  isBlocking() {
    if (this.layout === 'minimal') return this.input.buttonHoldMs('dodge') > 180;
    return this.input.isButtonPressed('block');
  }
  // In minimal mode, dodge fires on button-just-pressed before the hold
  // becomes a block. The scene consumes the edge.
  isDodging() {
    if (this.layout === 'minimal') {
      // Edge-trigger: only on the frame it was pressed, and only if it's a
      // short press — FightScene will consume via consumeBufferedDodge.
      return this.input.isButtonJustPressed('dodge');
    }
    return this.input.isButtonPressed('dodge');
  }
  isHeavyAttacking() {
    // ATK held for >300ms in minimal mode = charge
    if (this.layout === 'minimal') return this.input.buttonHoldMs('attack') > 300;
    return this.input.isButtonPressed('heavy');
  }

  // Minimal-mode inputs the scene should query each frame.
  // Returns an object the caller loops over:
  //   { light, heavy, kick, special1, special2, special3 }
  readMinimalActions() {
    if (this.layout !== 'minimal') return null;
    const i = this.input;
    const actions = {
      light: false, heavy: false, kick: false,
      special1: false, special2: false, special3: false, jump: false, assist: false,
    };

    if (i.isButtonJustPressed('jump')) actions.jump = true;
    if (i.isButtonJustPressed('assist')) actions.assist = true;

    // ATK double-tap → kick, single tap → light.
    // Heavy is a "just released after long hold" check handled below.
    if (i.isButtonJustPressed('attack')) {
      if (i.consumeButtonDoubleTap('attack')) actions.kick = true;
      else actions.light = true;
    }

    // SPC single/double-tap → special[0]/[1]; long hold → special[2].
    if (i.isButtonJustPressed('special')) {
      if (i.consumeButtonDoubleTap('special')) actions.special2 = true;
      else actions.special1 = true;
    }
    if (i.buttonHoldMs('special') > 500 && !this._spcHeld) {
      actions.special3 = true;
      this._spcHeld = true;
    }
    if (!i.isButtonPressed('special')) this._spcHeld = false;

    return actions;
  }

  // ── Draw ──────────────────────────────────────────────────────
  draw(r: Renderer) {
    if (!this.visible) return;
    const s = r.scale;

    for (const [name, btn] of Object.entries(this.buttonLayout)) {
      const isPressed = this.input.isButtonPressed(name);
      // Charge glow — grows the longer ATK is held in minimal mode
      let chargeRing = 0;
      if (this.layout === 'minimal' && name === 'attack') {
        chargeRing = Math.min(1, this.input.buttonHoldMs('attack') / 1000);
      }
      const alpha = isPressed ? 0.75 : this.alpha;

      r.drawRoundRect(btn.x, btn.y, btn.w, btn.h, 12 * s, btn.color, isPressed ? '#ffffff' : '#aaaaaa', alpha);

      // Charge ring on ATK
      if (chargeRing > 0) {
        const cx = btn.x + btn.w / 2;
        const cy = btn.y + btn.h / 2;
        const radius = btn.w / 2 * 0.9;
        r.drawArc(cx, cy, radius, -Math.PI / 2, -Math.PI / 2 + chargeRing * Math.PI * 2, '#ffcc33', 4 * s, chargeRing * 0.9, r.uiContainer);
      }

      const labelSize = btn.big ? Math.max(16, 18 * s) : Math.max(12, 14 * s);
      r.drawText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2, {
        size: labelSize,
        color: '#ffffff',
        style: 'bold',
        align: 'center',
        alpha: isPressed ? 1.0 : 0.85
      });
    }
  }
}
