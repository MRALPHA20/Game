// ── Campaign Map Scene ──────────────────────────────────────────

import { CHAPTERS } from '../data/Enemies.js';
import { loadSave } from '../core/Save.js';

export default class CampaignScene {
  constructor(game) {
    this.game = game;
    this.scroll = 0;
    this.selectedChapter = null;
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;
    const save = loadSave();

    r.clear();

    // Dark background
    r.drawRect(0, 0, W, H, '#0a0808');

    // Title
    r.drawText('CAMPAIGN', W / 2, 30, {
      size: 24, color: '#cc6600', style: 'bold', font: 'monospace',
      shadow: '#ff4400', shadowBlur: 10,
    });

    // Back button
    const backTap = input.getTapInRegion(10, 10, 80, 40);
    r.drawRoundRect(10, 10, 80, 35, 4, '#1a1008', '#664400', 0.7);
    r.drawText('< BACK', 50, 27, { size: 12, color: '#cc8844', font: 'monospace' });
    if (backTap || input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu');
      return;
    }

    // Chapter list
    const startY = 70;
    const chapterH = 55;
    const stageH = 42;
    let y = startY;

    // Two-pass rendering: first collect layout, then handle taps
    // This prevents chapter header taps from eating stage taps
    const layout = [];

    for (const chapter of CHAPTERS) {
      const isAccessible = chapter.id === 0 || this._isChapterComplete(save, chapter.id - 1) || save.premiumUnlocked;
      const isComplete = this._isChapterComplete(save, chapter.id);

      layout.push({ type: 'chapter', chapter, y, isAccessible, isComplete });
      y += chapterH + 4;

      if (this.selectedChapter === chapter.id) {
        for (let si = 0; si < chapter.stages.length; si++) {
          const stage = chapter.stages[si];
          const stageKey = `${chapter.id}-${si}`;
          const stageComplete = save.campaign.stagesCompleted.includes(stageKey);
          const prevComplete = si === 0 || save.campaign.stagesCompleted.includes(`${chapter.id}-${si - 1}`);

          if (y + stageH > H - 10) break;
          layout.push({ type: 'stage', chapter, stage, si, y, stageComplete, prevComplete });
          y += stageH + 3;
        }
      }
    }

    // Check stage taps FIRST (higher priority)
    let stageTapped = false;
    for (const item of layout) {
      if (item.type === 'stage') {
        const tap = input.getTapInRegion(40, item.y, W - 80, stageH);
        if (tap && item.prevComplete) {
          this.game.audio.play('menuSelect');
          this.game.startCharSelect('campaign', { chapter: item.chapter, si: item.si });
          return;
        }
        if (tap) stageTapped = true;
      }
    }

    // Then check chapter header taps (only if no stage was tapped)
    if (!stageTapped) {
      for (const item of layout) {
        if (item.type === 'chapter') {
          const tap = input.getTapInRegion(20, item.y, W - 40, chapterH);
          if (tap && item.isAccessible) {
            this.game.audio.play('menuSelect');
            this.selectedChapter = this.selectedChapter === item.chapter.id ? null : item.chapter.id;
            break;
          }
        }
      }
    }

    // Draw everything
    for (const item of layout) {
      if (item.type === 'chapter') {
        const { chapter, isAccessible, isComplete } = item;
        const alpha = isAccessible ? 0.9 : 0.3;

        r.drawRoundRect(20, item.y, W - 40, chapterH, 6,
          this.selectedChapter === chapter.id ? '#2a1a08' : '#150d05',
          isComplete ? '#44aa33' : isAccessible ? '#885500' : '#333',
          alpha);

        r.drawText(`Chapter ${chapter.id + 1}: ${chapter.name}`, W / 2, item.y + 18, {
          size: 14, color: isComplete ? '#44aa33' : '#ddaa66', style: 'bold',
          font: 'monospace', alpha,
        });
        r.drawText(chapter.description, W / 2, item.y + 38, {
          size: 10, color: '#887755', font: 'monospace', alpha,
        });
        if (isComplete) {
          r.drawText('COMPLETE', W - 40, item.y + 18, {
            size: 9, color: '#44aa33', font: 'monospace', align: 'right',
          });
        }
      } else {
        const { stage, y: sy, stageComplete, prevComplete } = item;
        const sAlpha = prevComplete ? 0.85 : 0.3;

        r.drawRoundRect(40, sy, W - 80, stageH, 4,
          stage.isBoss ? '#2a0a0a' : '#100a05',
          stageComplete ? '#338833' : stage.isBoss ? '#cc2200' : '#664400',
          sAlpha);

        const icon = stage.isBoss ? '★ ' : '  ';
        r.drawText(`${icon}${stage.name}`, W / 2 - 30, sy + 14, {
          size: 12, color: stage.isBoss ? '#ff4444' : '#ccaa77',
          style: stage.isBoss ? 'bold' : '', font: 'monospace', alpha: sAlpha,
        });
        r.drawText(`vs ${stage.enemy.name}  |  Gold: ${stage.rewards.gold}  XP: ${stage.rewards.xp}`, W / 2 - 10, sy + 30, {
          size: 9, color: '#887766', font: 'monospace', alpha: sAlpha,
        });

        if (stageComplete) {
          r.drawText('✓', W - 55, sy + 20, {
            size: 16, color: '#44aa33', font: 'monospace',
          });
        }
      }
    }

    // Keyboard nav
    if (input.isKeyJustPressed('ArrowDown') || input.isKeyJustPressed('KeyS')) {
      if (this.selectedChapter === null) this.selectedChapter = 0;
      else if (this.selectedChapter < CHAPTERS.length - 1) this.selectedChapter++;
    }
    if (input.isKeyJustPressed('ArrowUp') || input.isKeyJustPressed('KeyW')) {
      if (this.selectedChapter > 0) this.selectedChapter--;
    }
  }

  _isChapterComplete(save, chapterId) {
    const chapter = CHAPTERS[chapterId];
    if (!chapter) return false;
    const lastStageKey = `${chapterId}-${chapter.stages.length - 1}`;
    return save.campaign.stagesCompleted.includes(lastStageKey);
  }
}
