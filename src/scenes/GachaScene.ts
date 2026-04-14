// ── Gacha Scene — Shadow Summons ───────────────────────────────

import { loadSave, writeSave, spendGems } from '../core/Save.js';
import { SKINS, TIERS } from '../data/Skins.js';

export default class GachaScene {
  game: any;
  time: number;
  state: 'idle' | 'shaking' | 'reveal' | 'result';
  timer: number;
  currentPull: any[] | null;
  particles: any[];
  glowAlpha: number;

  constructor(game: any) {
    this.game = game;
    this.time = 0;
    this.state = 'idle'; // 'idle', 'shaking', 'reveal', 'result'
    this.timer = 0;
    
    this.currentPull = null;
    
    this.particles = [];
    this.glowAlpha = 0;
  }

  update(dt: number) {
    this.time += dt;
    this.timer += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const save = loadSave();

    r.drawRect(0, 0, r.W, r.H, '#0a0510');
    this._drawBackground(r);

    if (input.consumeTapInRegion(10, 10, 80, 40) || input.isKeyJustPressed('Escape')) {
      if (this.state === 'idle' || this.state === 'result') {
        this.game.changeScene('menu');
        return;
      }
    }

    switch (this.state) {
      case 'idle':
        this._drawIdle(r, input, save);
        break;
      case 'shaking':
        this._drawShaking(r);
        if (this.timer > 1500) {
          this.state = 'reveal';
          this.timer = 0;
          this.game.audio.play('victory');
        }
        break;
      case 'reveal':
        this._drawReveal(r);
        if (this.timer > 1000) {
          this.state = 'result';
          this.timer = 0;
        }
        break;
      case 'result':
        this._drawResult(r, input);
        break;
    }

    this._updateParticles(dt);
    this._drawParticles(r);
  }

  _drawBackground(r: any) {
    const cx = r.W / 2, cy = r.H / 2;
    r.drawRadialGradientCircle(cx, cy, 300 * r.scale, ['rgba(100, 50, 200, 0.2)', 'rgba(0, 0, 0, 0)']);
  }

  _drawIdle(r: any, input: any, save: any) {
    const W = r.W, H = r.H;
    r.drawText('SHADOW SUMMONS', W / 2, 60, { size: 30, color: '#aa88ff', style: 'bold', shadow: '#6600ff', shadowBlur: 15 });
    
    r.drawText(`YOUR GEMS: ${save.gems}`, W / 2, 100, { size: 14, color: '#00ffff', font: 'monospace' });

    const boxW = 180, boxH = 220;
    const bx = W / 2 - boxW / 2, by = H / 2 - boxH / 2 + 20;
    
    // Chest Visual
    r.drawRoundRect(bx, by, boxW, boxH, 10, '#1a0a2a', '#6644aa', 0.8);
    r.drawRect(bx + 20, by + 40, boxW - 40, 10, '#442266');
    r.drawText('?', W / 2, by + boxH / 2, { size: 60, color: '#aa88ff', alpha: 0.5 + Math.sin(this.time * 0.005) * 0.3 });

    // Single Pull
    const btnW = 140, btnH = 45;
    const b1x = W / 2 - btnW - 10, b1y = H - 80;
    r.drawRoundRect(b1x, b1y, btnW, btnH, 6, '#331155', '#aa88ff', 0.9);
    r.drawText('1 SUMMON', b1x + btnW / 2, b1y + 15, { size: 14, color: '#fff', style: 'bold' });
    r.drawText('5 GEMS', b1x + btnW / 2, b1y + 32, { size: 11, color: '#00ffff' });

    if (input.consumeTapInRegion(b1x, b1y, btnW, btnH)) {
      this._performPull(1);
    }

    // 10 Pull (Bonus)
    const b2x = W / 2 + 10, b2y = H - 80;
    r.drawRoundRect(b2x, b2y, btnW, btnH, 6, '#441133', '#ff88aa', 0.9);
    r.drawText('10 SUMMONS', b2x + btnW / 2, b2y + 15, { size: 14, color: '#fff', style: 'bold' });
    r.drawText('45 GEMS', b2x + btnW / 2, b2y + 32, { size: 11, color: '#ffcc00' });

    if (input.consumeTapInRegion(b2x, b2y, btnW, btnH)) {
      this._performPull(10);
    }
    
    r.drawText('< BACK', 50, 30, { size: 12, color: '#888' });
  }

  _performPull(count: number) {
    const cost = count === 1 ? 5 : 45;
    if (spendGems(cost)) {
      this.game.audio.play('menuSelect');
      this.state = 'shaking';
      this.timer = 0;
      this.currentPull = this._generatePulls(count);
    } else {
      this.game.audio.play('error');
      // Show message maybe?
    }
  }

  _generatePulls(count: number) {
    const results: any[] = [];
    const pool = SKINS.filter(s => s.tier !== 'DEFAULT'); // Don't pull starters

    const fallbackOrder = ['LEGENDARY', 'EPIC', 'RARE', 'COMMON'];
    for (let i = 0; i < count; i++) {
      const roll = Math.random();
      let tier: string;
      if (roll < 0.05) tier = 'LEGENDARY';
      else if (roll < 0.20) tier = 'EPIC';
      else if (roll < 0.50) tier = 'RARE';
      else tier = 'COMMON';

      // Cascade to a lower tier if the rolled pool is empty.
      let tierPool = pool.filter(s => s.tier === tier);
      if (!tierPool.length) {
        const startIdx = fallbackOrder.indexOf(tier);
        for (let j = startIdx + 1; j < fallbackOrder.length && !tierPool.length; j++) {
          tier = fallbackOrder[j];
          tierPool = pool.filter(s => s.tier === tier);
        }
      }
      if (!tierPool.length) continue; // Nothing pullable at all — skip this pull.
      const skin = tierPool[Math.floor(Math.random() * tierPool.length)];
      
      // Handle duplicates
      const save = loadSave();
      let isNew = false;
      if (!save.ownedSkins.includes(skin.id)) {
        save.ownedSkins.push(skin.id);
        isNew = true;
      } else {
        // Gold refund for duplicate
        const refund = ({ COMMON: 100, RARE: 300, EPIC: 1000, LEGENDARY: 2500 } as any)[tier];
        save.gold += refund;
      }
      writeSave(save);
      results.push({ skin, isNew, tier });
    }
    return results;
  }

  _drawShaking(r: any) {
    const offset = Math.sin(this.time * 0.05) * 5;
    const W = r.W, H = r.H;
    const boxW = 180, boxH = 220;
    const bx = W / 2 - boxW / 2 + offset, by = H / 2 - boxH / 2 + 20;
    
    r.drawRoundRect(bx, by, boxW, boxH, 10, '#2a1a4a', '#aa88ff', 1);
    this._spawnParticles(W / 2, H / 2, '#aa88ff', 2);
  }

  _drawReveal(r: any) {
    const W = r.W, H = r.H;
    const alpha = Math.min(1, this.timer / 500);
    r.drawRect(0, 0, W, H, `rgba(255,255,255,${alpha})`);
  }

  _drawResult(r: any, input: any) {
    const W = r.W, H = r.H;
    if (!this.currentPull || !this.currentPull.length) {
      this.state = 'idle';
      return;
    }
    // Show the best result in a multi-pull (highest tier), not just index 0.
    const rank: any = { LEGENDARY: 4, EPIC: 3, RARE: 2, COMMON: 1 };
    const pull = this.currentPull.reduce((a, b) => (rank[b.tier] > rank[a.tier] ? b : a));
    const skin = pull.skin;
    const tier = (TIERS as any)[pull.tier];
    const totalPulls = this.currentPull.length;

    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.9)');
    
    // Flare / Aura
    const cx = W/2, cy = H/2 - 40;
    r.drawRadialGradientCircle(cx, cy, 150, [tier.color, 'transparent'], r.uiContainer);

    r.drawText(pull.tier, W / 2, H / 2 - 160, { size: 18, color: tier.color, style: 'bold', shadow: '#000' });
    r.drawText(skin.name, W / 2, H / 2 - 130, { size: 28, color: '#fff', style: 'bold', shadow: tier.color });
    
    if (pull.isNew) {
        r.drawText('NEW CHARACTER UNLOCKED!', W / 2, H / 2 - 100, { size: 12, color: '#00ffaa', style: 'bold' });
    } else {
        const refund = ({ COMMON: 100, RARE: 300, EPIC: 1000, LEGENDARY: 2500 } as any)[pull.tier];
        r.drawText(`DUPLICATE: +${refund} Gold Refund`, W / 2, H / 2 - 100, { size: 12, color: '#aaaaaa' });
    }

    r.drawText(skin.desc, W / 2, H / 2 + 100, { size: 11, color: '#ccc', font: 'monospace', maxWidth: 300 });

    if (totalPulls > 1) {
      const newCount = this.currentPull.filter(p => p.isNew).length;
      r.drawText(`${totalPulls}-PULL · ${newCount} NEW`, W / 2, H / 2 + 130, { size: 11, color: '#ffcc66', font: 'monospace' });
    }

    r.drawRoundRect(W / 2 - 60, H - 100, 120, 40, 6, '#222', '#fff', 0.9);
    r.drawText('CONTINUE', W / 2, H - 80, { size: 14, color: '#fff' });

    if (input.consumeTapInRegion(W / 2 - 60, H - 100, 120, 40)) {
      this.state = 'idle';
      this.timer = 0;
    }
  }

  _updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt / 1000;
      p.y += p.vy * dt / 1000;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }

  _drawParticles(r: any) {
    this.particles.forEach(p => {
      r.drawRect(p.x, p.y, p.size, p.size, p.color, p.life / 1000);
    });
  }

  _spawnParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 200,
        vy: (Math.random() - 0.5) * 200,
        size: 2 + Math.random() * 3,
        color,
        life: 1000,
      });
    }
  }
}
