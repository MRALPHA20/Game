// ── Character Selection Scene ───────────────────────────────────

import { CHARACTER_LIST, getCharacterById } from '../data/Characters.js';
import { loadSave, writeSave } from '../core/Save.js';
import Skeleton from '../fighter/Skeleton.js';
import * as Moves from '../fighter/Moves.js';

export default class CharSelectScene {
  constructor(game, returnTo, fightData) {
    this.game = game;
    this.returnTo = returnTo || 'campaign';
    this.fightData = fightData || null;

    const save = loadSave();
    const savedId = save.selectedCharacter || 'ronin';
    this.selectedIndex = Math.max(0, CHARACTER_LIST.findIndex(c => c.id === savedId));

    // Preview skeleton
    this.previewSkeleton = new Skeleton();
    this.previewSkeleton.play(Moves.IDLE);
    this._applyCharacterToPreview();

    this.time = 0;
    this.confirmTimer = 0; // brief flash on confirm
  }

  _applyCharacterToPreview() {
    const char = CHARACTER_LIST[this.selectedIndex];
    this.previewSkeleton = new Skeleton();
    if (char.weapon) {
      this.previewSkeleton.weapon = { ...char.weapon };
    } else {
      this.previewSkeleton.weapon = null;
    }
    this.previewSkeleton.play(Moves.IDLE);
  }

  update(dt) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;

    // Update preview skeleton
    this.previewSkeleton.update(dt);
    if (!this.previewSkeleton.isPlaying()) {
      this.previewSkeleton.play(Moves.IDLE);
    }

    // Confirm animation
    if (this.confirmTimer > 0) {
      this.confirmTimer -= dt;
      if (this.confirmTimer <= 0) {
        this._confirmSelection();
        return;
      }
    }

    r.clear();

    // Background
    r.drawRect(0, 0, W, H, '#080608');

    // Subtle gradient overlay
    const ctx = r.ctx;
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, 'rgba(20,10,30,0.8)');
    bgGrad.addColorStop(1, 'rgba(5,2,8,0.9)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Title
    r.drawText('CHOOSE YOUR FIGHTER', W / 2, 30, {
      size: 22, color: '#ddaa44', style: 'bold', font: 'monospace',
      shadow: '#ff8800', shadowBlur: 12,
    });

    // Back button
    const backTap = input.getTapInRegion(10, 10, 80, 35);
    r.drawRoundRect(10, 10, 80, 30, 4, '#1a1008', '#664400', 0.8);
    r.drawText('< BACK', 50, 25, { size: 11, color: '#cc8844', font: 'monospace' });
    if (backTap || input.isKeyJustPressed('Escape')) {
      this.game.audio.play('menuSelect');
      if (this.returnTo === 'campaign') {
        this.game.changeScene('campaign');
      } else {
        this.game.changeScene('menu');
      }
      return;
    }

    // Layout: cards on left side, preview on right
    const isWide = W > 600;
    const cardAreaW = isWide ? W * 0.55 : W;
    const previewAreaX = isWide ? W * 0.58 : 0;
    const previewAreaW = isWide ? W * 0.42 : 0;

    // Card grid: 2 rows x 3 columns
    const cols = 3;
    const rows = 2;
    const cardPadX = 8;
    const cardPadY = 6;
    const gridStartY = 58;
    const cardW = Math.min(180, (cardAreaW - cardPadX * (cols + 1)) / cols);
    const cardH = isWide ? Math.min(130, (H - gridStartY - 80) / rows - cardPadY) : Math.min(100, (H * 0.55 - gridStartY) / rows - cardPadY);
    const gridW = cols * cardW + (cols - 1) * cardPadX;
    const gridStartX = (cardAreaW - gridW) / 2;

    for (let i = 0; i < CHARACTER_LIST.length; i++) {
      const char = CHARACTER_LIST[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = gridStartX + col * (cardW + cardPadX);
      const cy = gridStartY + row * (cardH + cardPadY);
      const isSelected = i === this.selectedIndex;

      // Card tap
      const tap = input.getTapInRegion(cx, cy, cardW, cardH);
      if (tap) {
        this.game.audio.play('menuSelect');
        this.selectedIndex = i;
        this._applyCharacterToPreview();
      }

      // Card background
      if (isSelected) {
        // Glow border
        ctx.save();
        ctx.shadowColor = char.eyeColor;
        ctx.shadowBlur = 15 + Math.sin(this.time * 0.004) * 5;
        r.drawRoundRect(cx - 2, cy - 2, cardW + 4, cardH + 4, 8, 'transparent', char.eyeColor, 0.9);
        ctx.restore();
        r.drawRoundRect(cx, cy, cardW, cardH, 6, '#1a1520', char.eyeColor, 1);
      } else {
        r.drawRoundRect(cx, cy, cardW, cardH, 6, '#100d14', '#333', 0.7);
      }

      // Number key hint
      r.drawText(`${i + 1}`, cx + 12, cy + 12, {
        size: 9, color: '#555', font: 'monospace',
      });

      // Character name
      r.drawText(char.name, cx + cardW / 2, cy + 16, {
        size: 11, color: isSelected ? char.eyeColor : '#aaa', style: 'bold', font: 'monospace',
      });

      // Title
      r.drawText(char.title, cx + cardW / 2, cy + 30, {
        size: 8, color: '#777', font: 'monospace',
      });

      // Stat bars
      const barStartY = cy + 42;
      const barH = 5;
      const barGap = 9;
      const barX = cx + 8;
      const barW = cardW - 16;
      const labelW = 28;
      const statBarW = barW - labelW - 4;

      // Max stat values for normalization
      const maxHp = 180, maxAtk = 20, maxDef = 14, maxSpd = 250;

      const statDefs = [
        { label: 'HP', val: char.stats.maxHp, max: maxHp, color: '#44cc44' },
        { label: 'ATK', val: char.stats.attack, max: maxAtk, color: '#ff6644' },
        { label: 'DEF', val: char.stats.defense, max: maxDef, color: '#4488ff' },
        { label: 'SPD', val: char.stats.speed, max: maxSpd, color: '#ffcc00' },
      ];

      for (let s = 0; s < statDefs.length; s++) {
        const sd = statDefs[s];
        const sy = barStartY + s * barGap;
        r.drawText(sd.label, barX + labelW - 2, sy + barH / 2, {
          size: 7, color: '#888', font: 'monospace', align: 'right',
        });
        r.drawBar(barX + labelW, sy, statBarW, barH,
          sd.val / sd.max, sd.color, 'rgba(255,255,255,0.08)', 'rgba(255,255,255,0.1)');
      }

      // Crit chance text below bars
      const critY = barStartY + statDefs.length * barGap + 2;
      if (critY + 10 < cy + cardH) {
        r.drawText(`CRIT: ${Math.round(char.stats.critChance * 100)}%`, cx + cardW / 2, critY + 4, {
          size: 7, color: '#cc8844', font: 'monospace',
        });
      }
    }

    // Preview area (right side on wide screens, bottom on narrow)
    const selChar = CHARACTER_LIST[this.selectedIndex];

    if (isWide) {
      // Draw preview skeleton
      const previewCenterX = previewAreaX + previewAreaW / 2;
      const previewY = H * 0.55;

      // Background panel
      r.drawRoundRect(previewAreaX + 10, 55, previewAreaW - 20, H - 120, 8, 'rgba(15,10,20,0.7)', '#333', 0.5);

      // Character name
      r.drawText(selChar.name, previewCenterX, 78, {
        size: 18, color: selChar.eyeColor, style: 'bold', font: 'monospace',
        shadow: selChar.eyeColor, shadowBlur: 10,
      });
      r.drawText(selChar.title, previewCenterX, 96, {
        size: 11, color: '#888', font: 'monospace',
      });

      // Description
      this._drawWrappedText(r, selChar.desc, previewCenterX, 116, previewAreaW - 50, {
        size: 9, color: '#999', font: 'monospace',
      });

      // Skeleton preview
      const skeletonScale = selChar.bodyScale * 2.2;
      r.drawSkeleton(this.previewSkeleton, previewCenterX, previewY, 1,
        selChar.color, selChar.weaponGlow, skeletonScale);

      // Draw eyes with character color
      // Eyes are already drawn by drawSkeleton using weaponGlow fallback, which works for our setup

      // Detailed stats panel
      const statsY = previewY + 60;
      const statsX = previewAreaX + 30;
      const statsW = previewAreaW - 60;
      const detailStats = [
        { label: 'Health', val: selChar.stats.maxHp },
        { label: 'Attack', val: selChar.stats.attack },
        { label: 'Defense', val: selChar.stats.defense },
        { label: 'Speed', val: selChar.stats.speed },
        { label: 'Crit Rate', val: `${Math.round(selChar.stats.critChance * 100)}%` },
        { label: 'Energy Regen', val: selChar.stats.energyRegen },
      ];

      for (let i = 0; i < detailStats.length; i++) {
        const sy = statsY + i * 16;
        if (sy > H - 65) break;
        r.drawText(detailStats[i].label, statsX, sy, {
          size: 9, color: '#888', font: 'monospace', align: 'left',
        });
        r.drawText(String(detailStats[i].val), statsX + statsW, sy, {
          size: 9, color: selChar.eyeColor, font: 'monospace', align: 'right',
        });
      }
    } else {
      // Narrow layout: preview below cards
      const previewY = H * 0.58;
      const previewCenterX = W / 2;

      r.drawRoundRect(10, previewY - 30, W - 20, H - previewY - 20, 8, 'rgba(15,10,20,0.7)', '#333', 0.5);

      r.drawText(selChar.name, previewCenterX - 60, previewY - 12, {
        size: 14, color: selChar.eyeColor, style: 'bold', font: 'monospace',
      });

      // Small skeleton preview
      const skeletonScale = selChar.bodyScale * 1.5;
      r.drawSkeleton(this.previewSkeleton, W * 0.8, previewY + 50, 1,
        selChar.color, selChar.weaponGlow, skeletonScale);

      // Description
      this._drawWrappedText(r, selChar.desc, previewCenterX - 20, previewY + 10, W * 0.55, {
        size: 8, color: '#999', font: 'monospace',
      });
    }

    // SELECT button
    const btnW = 160;
    const btnH = 38;
    const btnX = W / 2 - btnW / 2;
    const btnY = H - 52;

    const btnTap = input.getTapInRegion(btnX, btnY, btnW, btnH);
    const btnHover = this.confirmTimer > 0;

    if (btnHover) {
      r.drawRoundRect(btnX, btnY, btnW, btnH, 6, selChar.eyeColor, '#fff', 1);
      r.drawText('SELECTED!', W / 2, btnY + btnH / 2, {
        size: 14, color: '#000', style: 'bold', font: 'monospace',
      });
    } else {
      ctx.save();
      ctx.shadowColor = selChar.eyeColor;
      ctx.shadowBlur = 10 + Math.sin(this.time * 0.005) * 4;
      r.drawRoundRect(btnX, btnY, btnW, btnH, 6, '#1a1520', selChar.eyeColor, 0.95);
      ctx.restore();
      r.drawText('SELECT', W / 2, btnY + btnH / 2, {
        size: 14, color: selChar.eyeColor, style: 'bold', font: 'monospace',
      });
    }

    if ((btnTap || input.isKeyJustPressed('Enter')) && this.confirmTimer <= 0) {
      this.game.audio.play('menuSelect');
      this.confirmTimer = 300;
    }

    // Keyboard: 1-6 to select
    for (let i = 0; i < 6; i++) {
      if (input.isKeyJustPressed(`Digit${i + 1}`)) {
        this.game.audio.play('menuSelect');
        this.selectedIndex = i;
        this._applyCharacterToPreview();
      }
    }

    // Arrow key navigation
    if (input.isKeyJustPressed('ArrowRight') || input.isKeyJustPressed('KeyD')) {
      this.selectedIndex = (this.selectedIndex + 1) % 6;
      this._applyCharacterToPreview();
    }
    if (input.isKeyJustPressed('ArrowLeft') || input.isKeyJustPressed('KeyA')) {
      this.selectedIndex = (this.selectedIndex + 5) % 6;
      this._applyCharacterToPreview();
    }
    if (input.isKeyJustPressed('ArrowDown') || input.isKeyJustPressed('KeyS')) {
      this.selectedIndex = (this.selectedIndex + 3) % 6;
      this._applyCharacterToPreview();
    }
    if (input.isKeyJustPressed('ArrowUp') || input.isKeyJustPressed('KeyW')) {
      this.selectedIndex = (this.selectedIndex + 3) % 6;
      this._applyCharacterToPreview();
    }
  }

  _confirmSelection() {
    const char = CHARACTER_LIST[this.selectedIndex];
    const save = loadSave();
    save.selectedCharacter = char.id;
    writeSave(save);

    if (this.returnTo === 'campaign' && this.fightData) {
      this.game.startFight(this.fightData.chapter, this.fightData.si);
    } else if (this.returnTo === 'arena' && this.fightData) {
      this.game.startFight(this.fightData.chapter, this.fightData.si);
    } else {
      this.game.changeScene(this.returnTo || 'campaign');
    }
  }

  _drawWrappedText(r, text, x, y, maxWidth, opts) {
    const ctx = r.ctx;
    ctx.save();
    ctx.font = `${opts.style || ''} ${opts.size || 10}px ${opts.font || 'monospace'}`;
    const words = text.split(' ');
    let line = '';
    let lineY = y;

    for (const word of words) {
      const testLine = line ? line + ' ' + word : word;
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && line) {
        r.drawText(line, x, lineY, opts);
        line = word;
        lineY += (opts.size || 10) + 3;
      } else {
        line = testLine;
      }
    }
    if (line) {
      r.drawText(line, x, lineY, opts);
    }
    ctx.restore();
  }
}
