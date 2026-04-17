// ── Main Menu Scene — Gateway to the Void ────────────────────────

import { loadSave, writeSave } from '../core/Save.js';
import { getSkinById } from '../data/Skins.js';
import * as Moves from '../fighter/Moves.js';
import Skeleton from '../fighter/Skeleton.js';
import { t } from '../core/i18n.js';
import { hasDailyReward, countUnclaimedAchievements } from './DailyRewardScene.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';
import playServices from '../core/PlayServices.js';

export default class MenuScene {
  game: any;
  time: number;
  previewSkeleton: Skeleton;
  particles: any[];
  toastMessage: string | null;
  toastTimer: number;

  constructor(game: any) {
    this.game = game;
    this.time = 0;
    this.previewSkeleton = new Skeleton();
    this.previewSkeleton.play(Moves.IDLE);
    
    const save = loadSave() as any;
    const skin = getSkinById(save.selectedSkin || 'ronin') as any;
    (this.previewSkeleton as any).weapon = skin.weapon;

    this.particles = [];
    for (let i = 0; i < 30; i++) {
      this.particles.push({
        x: Math.random() * 800,
        y: Math.random() * 450,
        s: 1 + Math.random() * 2,
        vx: (Math.random() - 0.5) * 20,
        vy: -20 - Math.random() * 30,
        alpha: Math.random(),
      });
    }

    this.toastMessage = null;
    this.toastTimer = 0;
  }

  update(dt: number) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;

    r.drawRect(0, 0, W, H, '#050508');

    // Particles
    this.particles.forEach(p => {
      p.y += p.vy * (dt / 1000);
      if (p.y < -20) {
        p.y = H + 20;
        p.x = Math.random() * W;
      }
      const alpha = (p.alpha + Math.sin(this.time * 0.001) * 0.2) * 0.3;
      r.drawCircle(p.x * (W/800), p.y * (H/450), p.s * r.scale, '#4488ff', alpha);
    });

    // Preview Character
    const previewX = W * 0.75;
    const previewY = r.groundY;
    this.previewSkeleton.update(dt, previewX, previewY, -1);

    const save = loadSave() as any;
    const skin = getSkinById(save.selectedSkin || 'ronin') as any;
    r.drawSkeleton(this.previewSkeleton, previewX, previewY, -1, skin.color, skin.weaponGlow, 1.2, skin.features);

    // Skin name + tier label above preview
    const tierColor = skin.tier === 'LEGENDARY' ? '#ffaa00'
      : skin.tier === 'EPIC'      ? '#cc44ff'
      : skin.tier === 'RARE'      ? '#4488ff'
      : '#88cc88';
    r.drawText(skin.name || 'Shadow Ronin', previewX, previewY - 220, {
      size: 11, color: tierColor, style: 'bold', font: 'monospace',
    });
    r.drawText(skin.tier || 'DEFAULT', previewX, previewY - 205, {
      size: 8, color: tierColor + 'aa', font: 'monospace',
    });

    // "CHANGE" button below the preview
    const changeBtnW = 100, changeBtnH = 24;
    const changeBtnX = previewX - changeBtnW / 2;
    const changeBtnY = previewY + 10;
    const changeTap = input.consumeTapInRegion(changeBtnX, changeBtnY, changeBtnW, changeBtnH);
    r.drawRoundRect(changeBtnX, changeBtnY, changeBtnW, changeBtnH, 4, '#0a0812', tierColor, 0.8);
    r.drawText('CHANGE FIGHTER', previewX, changeBtnY + 12, {
      size: 7, color: tierColor, style: 'bold', font: 'monospace',
    });

    if (changeTap) {
      this.game.audio.play('menuSelect');
      this.game.startCharSelect('menu', null);
      return;
    }

    // Tap the fighter to make him attack
    if (input.getTapInRegion(previewX - 80, previewY - 200, 160, 200)) {
      const atks = [Moves.SWORD_SLASH, Moves.UPPER_SLASH, Moves.HEAVY_PUNCH];
      const randomAtk = atks[Math.floor(Math.random() * atks.length)];
      this.previewSkeleton.play(randomAtk as any, () => this.previewSkeleton.play(Moves.IDLE));
      this.game.audio.play('slash');
    }

    // Logo
    r.drawText('SHADOW RONIN', 40, 60, {
      size: 32, color: '#fff', style: 'bold', font: 'monospace', align: 'left',
      shadow: '#00ffff', shadowBlur: 15,
    });
    r.drawText('V O I D   E D I T I O N', 42, 90, {
      size: 10, color: '#00ffff', font: 'monospace', align: 'left',
    });

    // ── Buttons ──
    const isWide = W > 600;
    const titleX = 40;
    const btnW = 220;
    const btnH = 36;
    const startY = isWide ? 160 : 100;
    const gap = 44;

    const playButtons = [
      { label: t('menu.campaign'), scene: 'campaign', color: '#442200', border: '#cc6600' },
      { label: t('menu.arena'),    scene: 'arena',    color: '#440022', border: '#cc0066' },
      { label: 'ROGUE MODE',       scene: 'roguelike', color: '#002244', border: '#00ffff' },
      { label: 'ONLINE PVP  [SOON]', scene: 'online_versus', color: '#1a1a1a', border: '#336666' },
      { label: 'TOWER TRIALS',     scene: 'tower',      color: '#330044', border: '#aa44ff' },
      { label: 'TOURNAMENT',       scene: 'tournament', color: '#442200', border: '#ffcc00' },
      { label: t('menu.versus'),   scene: 'versus',     color: '#224400', border: '#66aa00' },
      { label: 'BOSS RUSH',        scene: 'bossrush',   color: '#440000', border: '#ff2200' },
    ];

    playButtons.forEach((btn, i) => {
      const bx = isWide ? titleX : W / 2 - btnW / 2;
      const by = startY + i * gap;
      const isHover = input.isMouseInRegion(bx, by, btnW, btnH);
      
      r.drawShadowWispButton(bx, by, btnW, btnH, btn.label, btn.color, isHover);

      if (input.consumeTapInRegion(bx, by, btnW, btnH)) {
        this.game.audio.play('menuSelect');
        this.game.changeScene(btn.scene);
      }
    });

    // ── Grid buttons ──
    const gridY = startY + playButtons.length * gap + 15;
    const halfW = (btnW - 10) / 2;
    const gridH = 32;
    const gridGap = 38;

    const gridButtons = [
      { label: t('menu.dojo'),     scene: 'dojo',     color: '#002244', border: '#4488cc' },
      { label: t('menu.skins'),    scene: 'skins',    color: '#332200', border: '#ff8800' },
      { label: t('menu.rewards'),  scene: 'rewards',  color: '#1a0a22', border: '#cc44ff' },
      { label: t('menu.gear'),     scene: 'shop',     color: '#002244', border: '#0088cc' },
      { label: t('menu.skills'),   scene: 'skills',   color: '#220044', border: '#8833cc' },
      { label: t('menu.gacha'),    scene: 'gacha',    color: '#2a0a2a', border: '#aa88ff' },
      { label: t('menu.rankings'), action: 'leaderboard', color: '#002211', border: '#00cc66' },
      { label: t('menu.store'),    scene: 'store',    color: '#444400', border: '#cccc00' },
      { label: t('menu.settings'), scene: 'settings',   color: '#222222', border: '#888888' },
      { label: 'SEASON PASS',      scene: 'seasonpass', color: '#221100', border: '#ffcc00' },
      { label: 'TUTORIAL',         scene: 'tutorial',   color: '#002200', border: '#44cc44' },
    ];

    gridButtons.forEach((btn, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const bx = (isWide ? titleX : W / 2 - btnW / 2) + col * (halfW + 10);
      const by = gridY + row * gridGap;
      const isHover = input.isMouseInRegion(bx, by, halfW, gridH);

      r.drawShadowWispButton(bx, by, halfW, gridH, btn.label, btn.color, isHover);

      if (input.consumeTapInRegion(bx, by, halfW, gridH)) {
        if (btn.scene) {
          this.game.audio.play('menuSelect');
          this.game.changeScene(btn.scene);
        } else if (btn.action === 'leaderboard') {
          this.game.audio.play('menuSelect');
          playServices.showLeaderboard('arena_score', () => {
            this._showToast('Rankings require Google Play Games — install the plugin to enable.');
          });
        }
      }

      // Red notification dot
      const rewBtn = gridButtons.find(b => b.scene === 'rewards')!;
      const idx = gridButtons.indexOf(rewBtn) as any;
      if (i === idx && (hasDailyReward() || countUnclaimedAchievements() > 0)) {
        const dotX = bx + halfW - 5;
        const dotY = by + 5;
        r.drawCircle(dotX, dotY, 6, '#ff3344', 1);
      }
    });

    // Toast
    if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        const ty = H - 40;
        r.drawText(this.toastMessage || '', W/2, ty, { size: 12, color: '#00ffff' });
    }
  }

  _showToast(msg: string) {
      this.toastMessage = msg;
      this.toastTimer = 2000;
  }
}
