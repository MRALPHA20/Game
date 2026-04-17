// ── Victory Scene — Campaign Complete ───────────────────────────

import { loadSave } from '../core/Save.js';
import { getSkinById } from '../data/Skins.js';
import Skeleton from '../fighter/Skeleton.js';
import * as Moves from '../fighter/Moves.js';

export default class VictoryScene {
  game: any;
  time: number;
  skeleton: Skeleton;
  particles: any[];
  timer: number;

  constructor(game: any) {
    this.game = game;
    this.time = 0;
    this.timer = 0;

    const save = loadSave() as any;
    const skin = getSkinById(save.selectedSkin || 'ronin') as any;
    this.skeleton = new Skeleton();
    this.skeleton.weapon = skin.weapon;
    this.skeleton.play(Moves.IDLE);

    this.particles = [];
    for (let i = 0; i < 60; i++) {
      this.particles.push({
        x: Math.random(), y: Math.random() * 0.6 + 0.4,
        vx: (Math.random() - 0.5) * 0.3, vy: -(0.05 + Math.random() * 0.15),
        color: ['#ff4400', '#ffaa00', '#00ffcc', '#ff00aa', '#ffffff'][Math.floor(Math.random() * 5)],
        size: 2 + Math.random() * 4,
      });
    }
  }

  update(dt: number) {
    this.time += dt;
    this.timer += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;
    const dtS = dt / 1000;

    r.drawRect(0, 0, W, H, '#050508');
    r.drawRadialGradientCircle(W / 2, H * 0.5, Math.min(W, H) * 0.55, ['rgba(180,100,0,0.18)', 'rgba(0,0,0,0)']);

    this.particles.forEach(p => {
      p.x += p.vx * dtS;
      p.y += p.vy * dtS;
      p.vy += 0.05 * dtS;
      if (p.y > 1.1) { p.y = -0.05; p.x = Math.random(); p.vy = -(0.05 + Math.random() * 0.15); }
      r.drawCircle(p.x * W, p.y * H, p.size, p.color, 0.85);
    });

    const save = loadSave() as any;
    const skin = getSkinById(save.selectedSkin || 'ronin') as any;
    const fx = W * 0.5, fy = r.groundY;
    this.skeleton.update(dt, fx, fy, 1);
    r.drawSkeleton(this.skeleton, fx, fy, 1, skin.color, skin.weaponGlow, 1.3, skin.features);

    const pulse = 1 + Math.sin(this.time * 0.003) * 0.03;
    r.drawText('SHADOW RONIN', W / 2, H * 0.12, {
      size: 38 * pulse, color: '#ffaa00', style: 'bold', font: 'monospace',
      shadow: '#ff4400', shadowBlur: 20,
    });
    r.drawText('CAMPAIGN COMPLETE', W / 2, H * 0.22, { size: 18, color: '#ffffff', style: 'bold', font: 'monospace' });
    r.drawText('You have restored honor to the Shadow Clan.', W / 2, H * 0.30, { size: 13, color: '#aabbcc', font: 'monospace' });

    const statY = H * 0.55;
    r.drawRoundRect(W / 2 - 160, statY - 10, 320, 115, 8, 'rgba(0,0,0,0.7)', '#ffaa00', 0.7);
    r.drawText(`Total Fights: ${save.totalFights}`,            W / 2, statY + 12, { size: 13, color: '#ffcc88' });
    r.drawText(`Total Wins: ${save.totalWins}`,                W / 2, statY + 32, { size: 13, color: '#88ffaa' });
    r.drawText(`Highest Combo: ${save.highestCombo}`,          W / 2, statY + 52, { size: 13, color: '#88ccff' });
    r.drawText(`Skins Collected: ${(save.ownedSkins||[]).length}`, W / 2, statY + 72, { size: 13, color: '#cc88ff' });
    r.drawText(`Level: ${save.level}`,                         W / 2, statY + 92, { size: 13, color: '#ffaa44' });

    if (this.timer > 2000) {
      const alpha = Math.min(1, (this.timer - 2000) / 600);
      r.drawText('TAP TO CONTINUE', W / 2, H * 0.88, { size: 16, color: '#00ffcc', style: 'bold', alpha });
      if (input.getTapInRegion(0, 0, W, H) || input.isKeyJustPressed('Escape')) {
        this.game.changeScene('menu');
      }
    }
  }
}
