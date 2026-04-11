// ── Main Menu Scene ─────────────────────────────────────────────

import { loadSave } from '../core/Save.js';
import { hasDailyReward, countUnclaimedAchievements } from './DailyRewardScene.js';

export default class MenuScene {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.particles = [];
    for (let i = 0; i < 40; i++) {
      this.particles.push({
        x: Math.random() * 1000,
        y: Math.random() * 800,
        vx: -10 - Math.random() * 20,
        vy: -5 + Math.random() * 10,
        size: 1 + Math.random() * 2,
        alpha: 0.1 + Math.random() * 0.3,
      });
    }
  }

  update(dt) {
    this.time += dt;
    const r = this.game.renderer;
    const W = r.W, H = r.H;
    const input = this.game.input;

    // Particles
    this.particles.forEach(p => {
      p.x += p.vx * dt / 1000;
      p.y += p.vy * dt / 1000;
      if (p.x < -10) p.x = W + 10;
      if (p.y < -10) p.y = H + 10;
      if (p.y > H + 10) p.y = -10;
    });

    // Draw
    r.clear();
    r.drawFightBackground('dojo', this.time);

    // Particles
    const ctx = r.ctx;
    this.particles.forEach(p => {
      ctx.fillStyle = `rgba(255,180,80,${p.alpha + Math.sin(this.time * 0.002 + p.x) * 0.1})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    });

    r.drawVignette();

    // Title
    const titleY = H * 0.15;
    r.drawText('SHADOW', W / 2, titleY, {
      size: Math.max(36, 50 * r.scale), color: '#000', style: 'bold',
      shadow: '#ff4400', shadowBlur: 20,
      stroke: '#ff660033', strokeWidth: 4,
    });
    r.drawText('RONIN', W / 2, titleY + 50 * r.scale, {
      size: Math.max(22, 30 * r.scale), color: '#cc3300', style: 'bold',
      shadow: '#ff4400', shadowBlur: 15,
    });
    r.drawText('A Shadow Fighting RPG', W / 2, titleY + 85 * r.scale, {
      size: 12, color: '#886644', font: 'monospace',
    });

    // Menu buttons — play modes (full width) + utility (2-column grid)
    const save = loadSave();
    const btnW = Math.min(240, W * 0.55);
    const btnH = 34;
    const startY = H * 0.30;
    const gap = 39;

    // ── Main play modes (full width) ──
    const playButtons = [
      { label: 'CAMPAIGN', scene: 'campaign', color: '#442200', border: '#cc6600' },
      { label: 'ARENA', scene: 'arena', color: '#440022', border: '#cc0066' },
      { label: 'VS MODE', scene: 'versus', color: '#224400', border: '#66aa00' },
      { label: 'TRAINING', scene: 'training', color: '#002244', border: '#4488cc' },
    ];

    playButtons.forEach((btn, i) => {
      const bx = W / 2 - btnW / 2;
      const by = startY + i * gap;
      r.drawRoundRect(bx, by, btnW, btnH, 6, btn.color, btn.border, 0.8);
      r.drawText(btn.label, W / 2, by + btnH / 2, {
        size: 16, color: '#ffffff', style: 'bold', font: 'monospace',
      });
      if (input.getTapInRegion(bx, by, btnW, btnH)) {
        this.game.audio.play('menuSelect');
        this.game.changeScene(btn.scene);
      }
    });

    // ── Grid buttons (2 columns) ──
    const gridY = startY + playButtons.length * gap + 8;
    const halfW = Math.min(115, (W - 30) / 2);
    const gridH = 30;
    const gridGap = 35;

    const gridButtons = [
      { label: 'SKINS', scene: 'skins', color: '#332200', border: '#ff8800' },
      { label: 'REWARDS', scene: 'rewards', color: '#1a0a22', border: '#cc44ff' },
      { label: 'EQUIPMENT', scene: 'shop', color: '#002244', border: '#0088cc' },
      { label: 'SKILLS', scene: 'skills', color: '#220044', border: '#8833cc' },
      { label: '★ STORE', scene: 'store', color: '#443300', border: '#ffaa00' },
    ];

    gridButtons.forEach((btn, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = W / 2 - halfW - 4 + col * (halfW + 8);
      const by = gridY + row * gridGap;

      r.drawRoundRect(bx, by, halfW, gridH, 5, btn.color, btn.border, 0.8);
      r.drawText(btn.label, bx + halfW / 2, by + gridH / 2, {
        size: 11, color: '#ffffff', style: 'bold', font: 'monospace',
      });

      if (input.getTapInRegion(bx, by, halfW, gridH)) {
        this.game.audio.play('menuSelect');
        this.game.changeScene(btn.scene);
      }
    });

    // Notification dot on REWARDS if daily available or achievements unclaimed
    const hasReward = hasDailyReward();
    const unclaimedCount = countUnclaimedAchievements();
    if (hasReward || unclaimedCount > 0) {
      const dotX = W / 2 + 4 + halfW - 6;
      const dotY = gridY + 2;
      r.ctx.fillStyle = '#ff3344';
      r.ctx.beginPath();
      r.ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
      r.ctx.fill();
      if (unclaimedCount > 0) {
        r.drawText(String(unclaimedCount), dotX, dotY, {
          size: 8, color: '#fff', font: 'monospace',
        });
      }
    }

    // Player info
    r.drawText(`Level ${save.level}  |  Gold: ${save.gold}`, W / 2, H * 0.86, {
      size: 12, color: '#aa8855', font: 'monospace',
    });
    r.drawText(`Wins: ${save.totalWins} / ${save.totalFights}  |  Best Combo: ${save.highestCombo}`, W / 2, H * 0.86 + 20, {
      size: 10, color: '#665544', font: 'monospace',
    });

    // Controls hint
    r.drawText('Tap buttons or use keyboard: A/D move, J/K/L attacks, S block, Space dodge', W / 2, H - 14, {
      size: 9, color: '#554433', font: 'monospace',
    });

    // Keyboard shortcuts
    if (input.isKeyJustPressed('Digit1') || input.isKeyJustPressed('Enter') || input.isKeyJustPressed('Space')) {
      this.game.audio.resume();
      this.game.audio.play('menuSelect');
      this.game.changeScene('campaign');
    }
    if (input.isKeyJustPressed('Digit2')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('shop');
    }
    if (input.isKeyJustPressed('Digit3')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('skills');
    }
    if (input.isKeyJustPressed('Digit4')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('store');
    }
    if (input.isKeyJustPressed('Digit5')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('versus');
    }
    if (input.isKeyJustPressed('Digit6')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('arena');
    }
    if (input.isKeyJustPressed('Digit7')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('training');
    }
  }
}
