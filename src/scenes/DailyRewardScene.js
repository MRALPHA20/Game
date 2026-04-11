// ── Daily Reward & Achievements Scene ───────────────────────────

import { loadSave, writeSave } from '../core/Save.js';
import { getTierInfo } from '../data/Skins.js';

const DAILY_REWARDS = [
  { day: 1, gold: 100, label: '100 Gold' },
  { day: 2, gold: 150, label: '150 Gold' },
  { day: 3, gold: 200, label: '200 Gold' },
  { day: 4, gold: 300, label: '300 Gold' },
  { day: 5, gold: 400, label: '400 Gold' },
  { day: 6, gold: 500, label: '500 Gold' },
  { day: 7, gold: 1000, label: '1000 Gold!' },
];

const ACHIEVEMENTS = [
  { id: 'first_blood', name: 'First Blood', desc: 'Win your first fight', check: s => s.totalWins >= 1, reward: 100 },
  { id: 'warrior', name: 'Warrior', desc: 'Win 10 fights', check: s => s.totalWins >= 10, reward: 300 },
  { id: 'champion', name: 'Champion', desc: 'Win 50 fights', check: s => s.totalWins >= 50, reward: 1000 },
  { id: 'legend', name: 'Legend', desc: 'Win 100 fights', check: s => s.totalWins >= 100, reward: 3000 },
  { id: 'combo_3', name: 'Combo Starter', desc: 'Land a 3-hit combo', check: s => s.highestCombo >= 3, reward: 100 },
  { id: 'combo_5', name: 'Combo Master', desc: 'Land a 5-hit combo', check: s => s.highestCombo >= 5, reward: 300 },
  { id: 'combo_10', name: 'Combo God', desc: 'Land a 10-hit combo', check: s => s.highestCombo >= 10, reward: 1000 },
  { id: 'arena_5', name: 'Survivor', desc: 'Reach Arena wave 5', check: s => (s.arena?.bestWave || 0) >= 5, reward: 200 },
  { id: 'arena_10', name: 'Gladiator', desc: 'Reach Arena wave 10', check: s => (s.arena?.bestWave || 0) >= 10, reward: 500 },
  { id: 'arena_20', name: 'Arena Legend', desc: 'Reach Arena wave 20', check: s => (s.arena?.bestWave || 0) >= 20, reward: 2000 },
  { id: 'rich', name: 'Gold Hoarder', desc: 'Accumulate 5000 gold', check: s => s.gold >= 5000, reward: 500 },
  { id: 'collector', name: 'Collector', desc: 'Own 3 skins', check: s => (s.ownedSkins?.length || 0) >= 3, reward: 500 },
  { id: 'chapter1', name: 'Dojo Graduate', desc: 'Complete Chapter 1', check: s => s.campaign.stagesCompleted.includes('0-6'), reward: 200 },
  { id: 'chapter5', name: 'Midway Hero', desc: 'Complete Chapter 5', check: s => s.campaign.stagesCompleted.includes('4-6'), reward: 1000 },
  { id: 'chapter10', name: 'Shadow Master', desc: 'Complete the final chapter', check: s => s.campaign.stagesCompleted.includes('9-7'), reward: 5000 },
  { id: 'level10', name: 'Rising Star', desc: 'Reach level 10', check: s => s.level >= 10, reward: 500 },
  { id: 'level25', name: 'Elite Fighter', desc: 'Reach level 25', check: s => s.level >= 25, reward: 2000 },
];

export default class DailyRewardScene {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.tab = 'daily'; // 'daily' or 'achievements'
    this.claimMessage = null;
    this.claimTimer = 0;
    this.scroll = 0;
  }

  update(dt) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;
    const save = loadSave();

    r.clear();
    r.drawRect(0, 0, W, H, '#08050d');

    // Title
    r.drawText('REWARDS', W / 2, 25, {
      size: 22, color: '#ffaa33', style: 'bold', font: 'monospace',
      shadow: '#ff6600', shadowBlur: 8,
    });

    // Back
    r.drawRoundRect(10, 10, 70, 30, 4, '#1a1008', '#664400', 0.7);
    r.drawText('< BACK', 45, 25, { size: 10, color: '#cc8844', font: 'monospace' });
    if (input.getTapInRegion(10, 10, 70, 30) || input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu'); return;
    }

    // Tabs
    const tabW = 120;
    ['daily', 'achievements'].forEach((t, i) => {
      const tx = W / 2 - tabW - 5 + i * (tabW + 10);
      const active = this.tab === t;
      r.drawRoundRect(tx, 50, tabW, 28, 4,
        active ? '#1a1510' : '#0a0808',
        active ? '#ffaa33' : '#444', active ? 1 : 0.5);
      r.drawText(t === 'daily' ? 'DAILY LOGIN' : 'ACHIEVEMENTS', tx + tabW / 2, 64, {
        size: 10, color: active ? '#ffcc44' : '#666', font: 'monospace',
      });
      if (input.getTapInRegion(tx, 50, tabW, 28)) this.tab = t;
    });

    if (this.tab === 'daily') {
      this._drawDaily(r, input, save, W, H);
    } else {
      this._drawAchievements(r, input, save, W, H);
    }

    // Claim message
    if (this.claimMessage && this.claimTimer > 0) {
      this.claimTimer -= dt;
      const alpha = Math.min(1, this.claimTimer / 500);
      r.drawRoundRect(W / 2 - 110, H * 0.4, 220, 36, 8, '#1a2a10', '#44aa33', alpha);
      r.drawText(this.claimMessage, W / 2, H * 0.4 + 18, {
        size: 12, color: '#66ff44', font: 'monospace', alpha,
      });
    }
  }

  _drawDaily(r, input, save, W, H) {
    // Initialize daily data
    if (!save.daily) save.daily = { lastClaim: 0, streak: 0 };
    const now = Date.now();
    const lastClaim = save.daily.lastClaim;
    const dayMs = 24 * 60 * 60 * 1000;
    const canClaim = (now - lastClaim) >= dayMs;
    const streak = save.daily.streak;
    const currentDay = Math.min(streak, 6); // 0-indexed into rewards, wraps at 7

    r.drawText(`Login Streak: ${streak} days`, W / 2, 100, {
      size: 14, color: '#ffcc44', font: 'monospace',
    });

    // Draw 7-day reward calendar
    const calW = Math.min(80, (W - 60) / 7);
    const calH = 90;
    const startX = (W - 7 * (calW + 6)) / 2;
    const calY = 125;

    DAILY_REWARDS.forEach((reward, i) => {
      const cx = startX + i * (calW + 6);
      const isClaimed = i < streak % 7 || (i === 0 && streak > 0 && streak % 7 === 0);
      const isCurrent = i === currentDay && canClaim;
      const isPast = i < currentDay;

      r.drawRoundRect(cx, calY, calW, calH, 5,
        isCurrent ? '#1a1a00' : isPast ? '#0a1a0a' : '#0a0808',
        isCurrent ? '#ffcc00' : isPast ? '#338833' : '#333',
        isCurrent ? 1 : 0.6);

      r.drawText(`Day ${reward.day}`, cx + calW / 2, calY + 16, {
        size: 9, color: isCurrent ? '#ffcc00' : '#888', font: 'monospace',
      });
      r.drawText('⬡', cx + calW / 2, calY + 40, {
        size: 18, color: isCurrent ? '#ffcc33' : isPast ? '#44aa33' : '#555',
      });
      r.drawText(reward.label, cx + calW / 2, calY + 62, {
        size: 8, color: isCurrent ? '#ffcc44' : '#777', font: 'monospace',
      });

      if (isPast) {
        r.drawText('✓', cx + calW - 8, calY + 10, { size: 12, color: '#44aa33' });
      }
    });

    // Claim button
    if (canClaim) {
      const btnW = 200, btnH = 44;
      const btnX = W / 2 - btnW / 2, btnY = calY + calH + 25;
      r.drawRoundRect(btnX, btnY, btnW, btnH, 6, '#2a1a00', '#ffaa33', 0.9);
      r.drawText('CLAIM REWARD', W / 2, btnY + btnH / 2, {
        size: 16, color: '#ffcc00', font: 'monospace', style: 'bold',
      });

      if (input.getTapInRegion(btnX, btnY, btnW, btnH) || input.isKeyJustPressed('Enter')) {
        const reward = DAILY_REWARDS[currentDay];
        save.gold += reward.gold;
        save.daily.lastClaim = now;
        save.daily.streak++;
        writeSave(save);
        this.game.audio.play('victory');
        this._showClaim(`+${reward.gold} Gold claimed!`);
      }
    } else {
      const nextClaimMs = dayMs - (now - lastClaim);
      const hrs = Math.floor(nextClaimMs / (60 * 60 * 1000));
      const mins = Math.floor((nextClaimMs % (60 * 60 * 1000)) / (60 * 1000));
      r.drawText(`Next reward in: ${hrs}h ${mins}m`, W / 2, calY + calH + 40, {
        size: 12, color: '#887744', font: 'monospace',
      });
    }
  }

  _drawAchievements(r, input, save, W, H) {
    if (!save.achievements) save.achievements = [];

    const startY = 90;
    const achH = 50;

    ACHIEVEMENTS.forEach((ach, i) => {
      const ay = startY + i * (achH + 4) - this.scroll;
      if (ay < 80 || ay > H - 10) return;

      const completed = ach.check(save);
      const claimed = save.achievements.includes(ach.id);

      r.drawRoundRect(15, ay, W - 30, achH, 5,
        claimed ? '#0a1508' : completed ? '#151008' : '#0a0808',
        claimed ? '#338833' : completed ? '#886633' : '#222',
        completed ? 0.9 : 0.4);

      // Name
      r.drawText(ach.name, 25, ay + 15, {
        size: 12, color: claimed ? '#44aa33' : completed ? '#ffcc44' : '#555',
        style: 'bold', font: 'monospace', align: 'left',
      });
      // Description
      r.drawText(ach.desc, 25, ay + 33, {
        size: 9, color: '#777', font: 'monospace', align: 'left',
      });

      // Reward / status
      if (claimed) {
        r.drawText('CLAIMED ✓', W - 25, ay + 20, {
          size: 10, color: '#44aa33', font: 'monospace', align: 'right',
        });
      } else if (completed) {
        const btnX = W - 100, btnY2 = ay + 10, btnW = 75, btnH2 = 30;
        r.drawRoundRect(btnX, btnY2, btnW, btnH2, 4, '#2a1a00', '#ffaa33', 0.9);
        r.drawText(`+${ach.reward}g`, btnX + btnW / 2, btnY2 + btnH2 / 2, {
          size: 10, color: '#ffcc00', font: 'monospace', style: 'bold',
        });
        if (input.getTapInRegion(btnX, btnY2, btnW, btnH2)) {
          save.gold += ach.reward;
          save.achievements.push(ach.id);
          writeSave(save);
          this.game.audio.play('victory');
          this._showClaim(`+${ach.reward} Gold!`);
        }
      } else {
        r.drawText(`+${ach.reward}g`, W - 25, ay + 20, {
          size: 9, color: '#553322', font: 'monospace', align: 'right',
        });
      }
    });

    // Scroll
    if (input.isKeyDown('ArrowDown')) this.scroll += 3;
    if (input.isKeyDown('ArrowUp')) this.scroll = Math.max(0, this.scroll - 3);
  }

  _showClaim(msg) {
    this.claimMessage = msg;
    this.claimTimer = 2000;
  }
}

// Helper: check if daily reward is available (used by MenuScene for notification dot)
export function hasDailyReward() {
  const save = loadSave();
  if (!save.daily) return true;
  return (Date.now() - save.daily.lastClaim) >= 24 * 60 * 60 * 1000;
}

// Helper: count unclaimed achievements
export function countUnclaimedAchievements() {
  const save = loadSave();
  if (!save.achievements) save.achievements = [];
  return ACHIEVEMENTS.filter(a => a.check(save) && !save.achievements.includes(a.id)).length;
}
