// ── Campaign Map Scene ──────────────────────────────────────────

import { CHAPTERS } from '../data/Enemies.js';
import { loadSave } from '../core/Save.js';
import Game from '../main.js';
import Renderer from '../core/Renderer.js';

export default class CampaignScene {
  game: Game;
  scroll: number;
  targetScroll: number;
  selectedChapter: number | null;
  time: number;
  particles: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    alpha: number;
    life: number;
  }[];

  constructor(game: Game) {
    this.game = game;
    this.scroll = 0;
    this.targetScroll = 0;
    this.selectedChapter = null;
    this.time = 0;
    
    this.particles = [];
    for (let i = 0; i < 30; i++) {
      this.particles.push({
        x: Math.random() * game.renderer.W,
        y: Math.random() * game.renderer.H,
        vx: (Math.random() - 0.5) * 10,
        vy: -15 - Math.random() * 20,
        size: 1 + Math.random() * 2,
        alpha: 0.2 + Math.random() * 0.4,
        life: Math.random() * 5000,
      });
    }
  }

  update(dt: number) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;
    const save = loadSave();

    // Update Particles
    this.particles.forEach(p => {
      p.x += p.vx * (dt / 1000);
      p.y += p.vy * (dt / 1000);
      p.life -= dt;
      if (p.y < -50 || p.life <= 0) {
        p.y = H + 50; p.x = Math.random() * W; p.life = 5000;
      }
    });

    // Smooth scroll
    this.scroll += (this.targetScroll - this.scroll) * 0.15;

    r.drawRect(0, 0, W, H, '#0a0808');
    
    // Draw background particles
    this.particles.forEach(p => {
      r.drawRect(p.x, p.y, p.size, p.size, '#ff6600', p.alpha * Math.min(1, p.life/1000));
    });

    // Title & Header
    r.drawRect(0, 0, W, 70, 'rgba(0,0,0,0.9)');
    r.drawText('WORLD MAP', W / 2, 35, {
      size: 26, color: '#ff8800', style: 'bold', font: 'monospace',
      shadow: '#ff4400', shadowBlur: 15,
    });

    this._drawStatsOverlay(r, W, H, save);

    // Back button
    r.drawRoundRect(15, 15, 90, 40, 6, '#2a1a10', '#aa6633', 0.8);
    r.drawText('↩ MENU', 60, 35, { size: 13, color: '#ffaa66', style: 'bold', font: 'monospace' });
    if (input.consumeTapInRegion(15, 15, 90, 40) || input.isKeyJustPressed('Escape')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('menu');
      return;
    }

    // Scroll handling
    if (input.isDragging()) {
      this.targetScroll += input.dragDeltaY;
    }
    if (input.wheelDeltaY) {
      this.targetScroll -= input.wheelDeltaY * 0.6;
    }

    // Layout
    const startY = 90;
    const chapterH = 80;
    const stageH = 50;
    let currentY = startY + this.scroll;

    const layout: any[] = [];
    for (const chapter of CHAPTERS) {
      const isAccessible = chapter.id === 0 || this._isChapterComplete(save, chapter.id - 1) || (save as any).allChaptersUnlocked;
      const isComplete = this._isChapterComplete(save, chapter.id);

      layout.push({ type: 'chapter', chapter, y: currentY, isAccessible, isComplete });
      currentY += chapterH + 10;

      if (this.selectedChapter === chapter.id) {
        for (let si = 0; si < chapter.stages.length; si++) {
          const stage = chapter.stages[si];
          const stageKey = `${chapter.id}-${si}`;
          const stageComplete = save.campaign.stagesCompleted.includes(stageKey);
          const prevComplete = si === 0 || save.campaign.stagesCompleted.includes(`${chapter.id}-${si - 1}`);

          layout.push({ type: 'stage', chapter, stage, si, y: currentY, stageComplete, prevComplete });
          currentY += stageH + 6;
        }
        currentY += 10; // Extra padding after a chapter's stages
      }
    }

    const minScroll = Math.min(0, H - 100 - (currentY - this.scroll));
    this.targetScroll = Math.max(minScroll, Math.min(0, this.targetScroll));

    // Handle Input
    let stageTapped = false;
    layout.forEach(item => {
      if (item.y + 120 < 0 || item.y > H + 120) return;

      if (item.type === 'stage') {
        if (input.consumeTapInRegion(50, item.y, W - 100, stageH) && (item.prevComplete || (save as any).allChaptersUnlocked)) {
          this.game.audio.play('menuSelect');
          this.game.startCharSelect('campaign', { chapter: item.chapter, si: item.si });
          stageTapped = true;
        }
      }
    });

    if (!stageTapped) {
      layout.forEach(item => {
        if (item.type === 'chapter') {
          if (input.consumeTapInRegion(20, item.y, W - 40, chapterH) && item.isAccessible) {
            this.game.audio.play('menuSelect');
            this.selectedChapter = this.selectedChapter === item.chapter.id ? null : item.chapter.id;
          }
        }
      });
    }

    // Draw
    layout.forEach(item => {
      if (item.y + 120 < 0 || item.y > H + 120) return;

      if (item.type === 'chapter') {
        const { chapter, isAccessible, isComplete } = item;
        const alpha = isAccessible ? 1 : 0.4;
        const active = this.selectedChapter === chapter.id;

        r.drawRoundRect(20, item.y, W - 40, chapterH, 10,
          active ? '#3a2008' : '#1a0d05',
          isComplete ? '#44aa33' : isAccessible ? (active ? '#ffaa00' : '#885500') : '#333',
          alpha);

        const iconSize = 60;
        r.drawRect(35, item.y + 10, iconSize, chapterH - 20, '#000');
        const bgCols: any = { dojo: '#5c2a15', forest: '#0a2a0a', temple: '#2a0a3a', volcano: '#4a0a00', throne: '#1a0a2a', cemetery: '#1a0a30', nightCity: '#050510', snowMountain: '#4a6a8a', underwater: '#002244' };
        r.drawRect(37, item.y + 12, iconSize - 4, chapterH - 24, bgCols[chapter.background] || '#333');

        r.drawText(`CHAPTER ${chapter.id + 1}`, 110, item.y + 25, {
          size: 15, color: isComplete ? '#44ff44' : '#ffaa00', style: 'bold', align: 'left', alpha
        });
        r.drawText(chapter.name.toUpperCase(), 110, item.y + 45, {
          size: 12, color: '#fff', style: 'bold', align: 'left', alpha
        });
        r.drawText(chapter.description, 110, item.y + 63, {
          size: 10, color: '#aaa', align: 'left', alpha
        });

        if (isComplete) r.drawText('✓ COMPLETED', W - 45, item.y + 25, { size: 10, color: '#44aa33', align: 'right', style: 'bold' });
        else if (!isAccessible) r.drawText('LOCKED', W - 45, item.y + 25, { size: 10, color: '#666', align: 'right', style: 'bold' });
        
        if (isAccessible) {
            r.drawText(active ? '▲' : '▼', W - 45, item.y + 55, { size: 14, color: '#885500', align: 'right' });
        }
      } else {
        const { stage, si, stageComplete, prevComplete } = item;
        const alpha = (prevComplete || (save as any).allChaptersUnlocked) ? 1 : 0.4;

        r.drawRoundRect(60, item.y, W - 110, stageH, 8,
          stage.isBoss ? '#4a0000' : '#22150a',
          stageComplete ? '#338833' : stage.isBoss ? '#ff4400' : '#554433',
          alpha);

        r.drawText(stage.name, 80, item.y + 20, {
          size: 14, color: stage.isBoss ? '#ff9999' : '#eec088', style: 'bold', align: 'left', alpha
        });
        r.drawText(`Boss: ${stage.enemy.name} | Reward: ${stage.rewards.gold}G`, 80, item.y + 38, {
          size: 10, color: '#998', align: 'left', alpha
        });

        if (stageComplete) {
          r.drawText('✓', W - 80, item.y + 25, { size: 20, color: '#44ff44' });
        } else if (stage.isBoss) {
          r.drawText('BOSS', W - 80, item.y + 25, { size: 10, color: '#ff4400', style: 'bold' });
        }
      }
    });

    if (input.isKeyJustPressed('ArrowDown') || input.isKeyJustPressed('KeyS')) {
      if (this.selectedChapter === null) this.selectedChapter = 0;
      else if (this.selectedChapter < CHAPTERS.length - 1) this.selectedChapter++;
    }
    if (input.isKeyJustPressed('ArrowUp') || input.isKeyJustPressed('KeyW')) {
      if (this.selectedChapter !== null && this.selectedChapter > 0) this.selectedChapter--;
    }
  }

  _drawStatsOverlay(r: Renderer, W: number, H: number, save: any) {
    const statW = 120, statH = 45;
    r.drawRoundRect(W - statW - 15, 15, statW, statH, 6, 'rgba(0,0,0,0.6)', '#ff8800');
    r.drawText(`LEVEL ${save.level}`, W - statW/2 - 15, 27, { size: 11, color: '#ffaa00', style: 'bold' });
    r.drawText(`${save.gold} GOLD`, W - statW/2 - 15, 43, { size: 11, color: '#fff', style: 'bold' });
  }

  _isChapterComplete(save: any, chapterId: number) {
    const chapter = CHAPTERS[chapterId];
    if (!chapter) return false;
    const lastStageKey = `${chapter.id}-${chapter.stages.length - 1}`;
    return save.campaign.stagesCompleted.includes(lastStageKey);
  }
}

