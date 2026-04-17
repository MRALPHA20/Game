// ── Daily Reward & Achievements Scene ───────────────────────────

import { loadSave, writeSave } from '../core/Save.js';
import { getTierInfo } from '../data/Skins.js';
import ads from '../core/Ads.js';
import playServices from '../core/PlayServices.js';
import { missions } from '../core/Missions.js';
import Game from '../main.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';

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
  { id: 'first_blood', name: 'First Blood', desc: 'Win your first fight', check: (s: any) => s.totalWins >= 1, reward: 100 },
  { id: 'warrior', name: 'Warrior', desc: 'Win 10 fights', check: (s: any) => s.totalWins >= 10, reward: 300 },
  { id: 'champion', name: 'Champion', desc: 'Win 50 fights', check: (s: any) => s.totalWins >= 50, reward: 1000 },
  { id: 'legend', name: 'Legend', desc: 'Win 100 fights', check: (s: any) => s.totalWins >= 100, reward: 3000 },
  { id: 'combo_3', name: 'Combo Starter', desc: 'Land a 3-hit combo', check: (s: any) => s.highestCombo >= 3, reward: 100 },
  { id: 'combo_5', name: 'Combo Master', desc: 'Land a 5-hit combo', check: (s: any) => s.highestCombo >= 5, reward: 300 },
  { id: 'combo_10', name: 'Combo God', desc: 'Land a 10-hit combo', check: (s: any) => s.highestCombo >= 10, reward: 1000 },
  { id: 'arena_5', name: 'Survivor', desc: 'Reach Arena wave 5', check: (s: any) => (s.arena?.bestWave || 0) >= 5, reward: 200 },
  { id: 'arena_10', name: 'Gladiator', desc: 'Reach Arena wave 10', check: (s: any) => (s.arena?.bestWave || 0) >= 10, reward: 500 },
  { id: 'arena_20', name: 'Arena Legend', desc: 'Reach Arena wave 20', check: (s: any) => (s.arena?.bestWave || 0) >= 20, reward: 2000 },
  { id: 'rich', name: 'Gold Hoarder', desc: 'Accumulate 5000 gold', check: (s: any) => s.gold >= 5000, reward: 500 },
  { id: 'collector', name: 'Collector', desc: 'Own 3 skins', check: (s: any) => (s.ownedSkins?.length || 0) >= 3, reward: 500 },
  { id: 'chapter1', name: 'Dojo Graduate', desc: 'Complete Chapter 1', check: (s: any) => s.campaign.stagesCompleted.includes('0-6'), reward: 200 },
  { id: 'chapter5', name: 'Midway Hero', desc: 'Complete Chapter 5', check: (s: any) => s.campaign.stagesCompleted.includes('4-6'), reward: 1000 },
  { id: 'chapter10', name: 'Shadow Master', desc: 'Complete the final chapter', check: (s: any) => s.campaign.stagesCompleted.includes('9-7'), reward: 5000 },
  { id: 'level10', name: 'Rising Star', desc: 'Reach level 10', check: (s: any) => s.level >= 10, reward: 500 },
  { id: 'level25', name: 'Elite Fighter', desc: 'Reach level 25', check: (s: any) => s.level >= 25, reward: 2000 },
];

const CHALLENGE_TYPES = [
  { id: 'wins', name: 'Victor', desc: 'Win {n} fights', goal: 3, reward: 200, type: 'daily' },
  { id: 'combos', name: 'Combo Master', desc: 'Reach a {n}-hit combo', goal: 8, reward: 150, type: 'daily' },
  { id: 'damage', name: 'Slayer', desc: 'Deal {n} total damage', goal: 500, reward: 250, type: 'daily' },
  { id: 'arena', name: 'Gladiator', desc: 'Reach Wave {n} in Arena', goal: 10, reward: 300, type: 'daily' },
  { id: 'perfect', name: 'Untouchable', desc: 'Win {n} fight without taking damage', goal: 1, reward: 500, type: 'daily' },
  // Weekly
  { id: 'wins_week', name: 'Grand Champion', desc: 'Win {n} total fights', goal: 20, reward: 1500, type: 'weekly' },
  { id: 'arena_week', name: 'Endless Warrior', desc: 'Reach Wave {n} in Arena', goal: 25, reward: 2000, type: 'weekly' },
  { id: 'level_week', name: 'Rising Legend', desc: 'Gain {n} levels', goal: 3, reward: 1000, type: 'weekly' },
];

export default class DailyRewardScene {
  game: Game;
  time: number;
  tab: 'daily' | 'achievements' | 'challenges';
  claimMessage: string | null;
  claimTimer: number;
  scroll: number;

  constructor(game: Game) {
    this.game = game;
    this.time = 0;
    this.tab = 'daily'; // 'daily', 'achievements', 'challenges'
    this.claimMessage = null;
    this.claimTimer = 0;
    this.scroll = 0;
    this._initChallenges();
  }

  _initChallenges() {
    const save = loadSave() as any;
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const weekMs = 7 * dayMs;

    if (!save.challenges) save.challenges = { daily: [], weekly: [], lastDailyReset: 0, lastWeeklyReset: 0 };

    // Reset Dailies
    if (now - save.challenges.lastDailyReset >= dayMs) {
      save.challenges.daily = this._pickRandomChallenges('daily', 3);
      save.challenges.lastDailyReset = now;
      writeSave(save);
    }

    // Reset Weeklies
    if (now - save.challenges.lastWeeklyReset >= weekMs) {
      save.challenges.weekly = this._pickRandomChallenges('weekly', 2);
      save.challenges.lastWeeklyReset = now;
      writeSave(save);
    }
  }

  _pickRandomChallenges(type: any, count: any) {
    const pool = CHALLENGE_TYPES.filter(c => c.type === type);
    const result: any[] = [];
    for (let i = 0; i < count; i++) {
      if (pool.length === 0) break;
      const idx = Math.floor(Math.random() * pool.length);
      const c = pool.splice(idx, 1)[0];
      result.push({ ...c, progress: 0, claimed: false } as any);
    }
    return result;
  }

  update(dt: any) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;
    const save = loadSave() as any;

    r.drawRect(0, 0, W, H, '#08050d');

    // Title
    r.drawText('REWARDS', W / 2, 25, {
      size: 22, color: '#ffaa33', style: 'bold', font: 'monospace',
      shadow: '#ff6600', shadowBlur: 8,
    });

    // Back
    r.drawRoundRect(10, 10, 70, 30, 4, '#1a1008', '#664400', 0.7);
    r.drawText('< BACK', 45, 25, { size: 10, color: '#cc8844', font: 'monospace' });
    if (input.consumeTapInRegion(10, 10, 70, 30) || input.isKeyJustPressed('Escape')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('menu'); return;
    }

    // Tabs
    const tabs = ['daily', 'challenges', 'achievements'];
    const tabW = 100;
    tabs.forEach((t, i) => {
      const tx = W / 2 - (tabs.length * (tabW + 10)) / 2 + i * (tabW + 10);
      const active = this.tab === t;
      r.drawRoundRect(tx, 50, tabW, 28, 4,
        active ? '#1a1510' : '#0a0808',
        active ? '#ffaa33' : '#444', active ? 1 : 0.5);
      
      let label = t.toUpperCase();
      if (t === 'daily') label = 'LOGIN';
      
      r.drawText(label, tx + tabW / 2, 64, {
        size: 9, color: active ? '#ffcc44' : '#666', font: 'monospace',
      });
      if (input.consumeTapInRegion(tx, 50, tabW, 28)) {
        this.game.audio.play('menuSelect');
        this.tab = t as any;
        this.scroll = 0;
      }
    });

    if (this.tab === 'daily') this._drawDaily(r, input, save, W, H);
    else if (this.tab === 'challenges') this._drawChallenges(r, input, save, W, H);
    else this._drawAchievements(r, input, save, W, H);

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

  _drawDaily(r: any, input: any, save: any, W: any, H: any) {
    if (!save.daily) save.daily = { lastClaim: 0, streak: 0 };

    // ── Calendar-day comparison ────────────────────────────────────
    // We compare YYYY-MM-DD strings so the claim resets at midnight
    // local time regardless of when in the day the player logs in.
    const toDateStr = (ts: number) => new Date(ts).toLocaleDateString('en-CA'); // YYYY-MM-DD
    const todayStr = toDateStr(Date.now());
    const lastClaimStr = save.daily.lastClaim ? toDateStr(save.daily.lastClaim) : '';
    const canClaim = todayStr !== lastClaimStr;

    // Streak reset: if the player missed more than 1 calendar day, reset to 0
    if (save.daily.lastClaim > 0) {
      const daysSinceLastClaim = Math.floor((Date.now() - save.daily.lastClaim) / (24 * 60 * 60 * 1000));
      if (daysSinceLastClaim > 1 && todayStr !== lastClaimStr) {
        // Check repairedDays in loginStreak
        const loginStreak = save.loginStreak || { streak: 0, lastLoginDate: '', repairedDays: 0 };
        if (!save.loginStreak) save.loginStreak = loginStreak;
        // Streak broken — reset (repair logic handled separately)
        save.daily.streak = 0;
        writeSave(save);
      }
    }

    const now = Date.now();
    const lastClaim = save.daily.lastClaim;
    const streak = save.daily.streak;
    const currentDay = Math.min(streak % 7, 6);

    r.drawText(`Login Streak: ${streak} days`, W / 2, 100, {
      size: 14, color: '#ffcc44', font: 'monospace',
    });

    const calW = Math.min(80, (W - 60) / 7);
    const calH = 90;
    const startX = (W - 7 * (calW + 6)) / 2;
    const calY = 125;

    DAILY_REWARDS.forEach((reward, i) => {
      const cx = startX + i * (calW + 6);
      const isClaimed = i < streak % 7;
      const isCurrent = i === (streak % 7) && canClaim;
      const isPast = i < (streak % 7);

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

    if (canClaim) {
      const btnW = 200, btnH = 44;
      const btnX = W / 2 - btnW / 2, btnY = calY + calH + 25;
      
      r.drawRoundRect(btnX, btnY, btnW, btnH, 6, '#2a1a00', '#ffaa33', 0.9);
      r.drawText('CLAIM REWARD', W / 2, btnY + btnH / 2, {
        size: 16, color: '#ffcc00', font: 'monospace', style: 'bold',
      });

      // Reward doubling ad button
      const adBtnY = btnY + btnH + 10;
      r.drawRoundRect(btnX, adBtnY, btnW, 30, 6, '#001a2a', '#00ccff', 0.8);
      r.drawText('📺 DOUBLE WITH AD', W / 2, adBtnY + 15, {
        size: 10, color: '#00ccff', font: 'monospace',
      });

      if (input.consumeTapInRegion(btnX, btnY, btnW, btnH)) {
        const reward = DAILY_REWARDS[currentDay];
        // Day 7 special reward: 1000 gold + 1 gem
        const goldReward = reward.gold;
        const gemReward = currentDay === 6 ? 1 : 0;
        save.gold += goldReward;
        if (gemReward > 0) save.gems = (save.gems || 0) + gemReward;
        save.daily.lastClaim = now;
        save.daily.streak++;
        if (save.loginStreak) save.loginStreak.lastLoginDate = todayStr;
        writeSave(save);
        this.game.audio.play('victory');
        const msg = gemReward > 0
          ? `+${goldReward} Gold + ${gemReward} 💎 Gem!`
          : `+${goldReward} Gold claimed!`;
        this._showClaim(msg);
      }

      if (input.consumeTapInRegion(btnX, adBtnY, btnW, 30)) {
        ads.showRewardAd().then((success: any) => {
          if (success) {
            const reward = DAILY_REWARDS[currentDay];
            const gemReward = currentDay === 6 ? 2 : 0;
            save.gold += reward.gold * 2;
            if (gemReward > 0) save.gems = (save.gems || 0) + gemReward;
            save.daily.lastClaim = now;
            save.daily.streak++;
            if (save.loginStreak) save.loginStreak.lastLoginDate = todayStr;
            writeSave(save);
            this.game.audio.play('victory');
            this._showClaim(`+${reward.gold * 2} Gold (Doubled!)`);
          }
        });
      }
    } else {
      const dayMs = 24 * 60 * 60 * 1000;
      const nextClaimMs = dayMs - (now - lastClaim);
      const hrs = Math.floor(nextClaimMs / (60 * 60 * 1000));
      const mins = Math.floor((nextClaimMs % (60 * 60 * 1000)) / (60 * 1000));
      r.drawText(`Next reward in: ${hrs}h ${mins}m`, W / 2, calY + calH + 40, {
        size: 12, color: '#887744', font: 'monospace',
      });
    }
  }

  _drawAchievements(r: any, input: any, save: any, W: any, H: any) {
    const startY = 100;
    const achH = 60;
    const missionList = missions.getMissions();

    missionList.forEach((m, i) => {
      const ay = startY + i * (achH + 8) - this.scroll;
      if (ay < 80 || ay > H - 10) return;

      r.drawRoundRect(15, ay, W - 30, achH, 6,
        m.isClaimed ? '#0a1508' : m.isCompleted ? '#151a08' : '#0a0a0a',
        m.isClaimed ? '#338833' : m.isCompleted ? '#ccff00' : '#333',
        m.isCompleted ? 0.9 : 0.5);

      r.drawText(m.name, 30, ay + 18, {
        size: 13, color: m.isClaimed ? '#44aa33' : '#fff', style: 'bold', align: 'left'
      });
      r.drawText(m.desc, 30, ay + 36, {
        size: 10, color: '#888', align: 'left'
      });

      // Progress
      const barW = 120, barH = 6;
      r.drawBar(30, ay + 45, barW, barH, Math.min(1, m.current / m.goal), m.isCompleted ? '#ccff00' : '#444');
      r.drawText(`${m.current}/${m.goal}`, 30 + barW + 10, ay + 50, { size: 9, color: '#aaa', align: 'left' });

      if (m.isClaimed) {
        r.drawText('CLAIMED ✓', W - 30, ay + achH/2, { size: 11, color: '#44aa33', align: 'right' });
      } else if (m.isCompleted) {
        const btnW = 85, btnH = 35;
        const bx = W - 15 - btnW - 10, by = ay + achH/2 - btnH/2;
        r.drawRoundRect(bx, by, btnW, btnH, 4, '#1a2a00', '#ccff00', 0.9);
        r.drawText(`CLAIM ${m.reward}💎`, bx + btnW/2, by + btnH/2, { size: 9, color: '#000', style: 'bold' });
        
        if (input.consumeTapInRegion(bx, by, btnW, btnH)) {
            if (missions.claimReward(m.id)) {
                this.game.audio.play('victory');
                this._showClaim(`+${m.reward} Gems claimed!`);
                (this.game as any).showNotification?.(`Mission: ${m.name} — +${m.reward} Gems`, '#00ffcc');
            }
        }
      } else {
        r.drawText(`${m.reward}💎`, W - 30, ay + achH/2, { size: 11, color: '#00ffff', align: 'right' });
      }
    });

    if (input.isKeyDown('ArrowDown')) this.scroll += 4;
    if (input.isKeyDown('ArrowUp')) this.scroll = Math.max(0, this.scroll - 4);
  }

  _drawChallenges(r: any, input: any, save: any, W: any, H: any) {
    const startY = 100;
    const itemH = 65;
    let currentY = startY;

    r.drawText('DAILY CHALLENGES', 20, currentY - 10, { size: 11, color: '#ffaa00', align: 'left', style: 'bold' });
    
    const all = [...save.challenges.daily, ...save.challenges.weekly];
    
    all.forEach((c, i) => {
      const isWeekly = c.type === 'weekly';
      if (isWeekly && i > 0 && all[i-1].type === 'daily') {
          currentY += 25;
          r.drawText('WEEKLY CHALLENGES', 20, currentY - 10, { size: 11, color: '#cc44ff', align: 'left', style: 'bold' });
      }

      const ay = currentY;
      const completed = c.progress >= c.goal;
      const claimed = c.claimed;

      r.drawRoundRect(15, ay, W - 30, itemH, 6,
        claimed ? '#0a1508' : completed ? '#151008' : '#0a0a0a',
        claimed ? '#338833' : completed ? '#ffaa00' : isWeekly ? '#663388' : '#333',
        completed ? 0.9 : 0.5);

      r.drawText(c.name, 30, ay + 18, { size: 13, color: claimed ? '#44aa33' : '#fff', style: 'bold', align: 'left' });
      r.drawText(c.desc.replace('{n}', c.goal), 30, ay + 36, { size: 10, color: '#888', align: 'left' });
      
      // Progress Bar
      const barW = 120, barH = 8;
      r.drawBar(30, ay + 45, barW, barH, Math.min(1, c.progress / c.goal), completed ? '#ffaa00' : '#444');
      r.drawText(`${c.progress}/${c.goal}`, 30 + barW + 10, ay + 52, { size: 9, color: '#aaa', align: 'left' });

      if (claimed) {
        r.drawText('CLAIMED ✓', W - 30, ay + itemH/2, { size: 11, color: '#44aa33', align: 'right' });
      } else if (completed) {
        const btnW = 80, btnH = 35;
        const bx = W - 15 - btnW - 10, by = ay + itemH/2 - btnH/2;
        r.drawRoundRect(bx, by, btnW, btnH, 4, '#2a1a00', '#ffaa33', 0.9);
        r.drawText(`CLAIM ${c.reward}G`, bx + btnW/2, by + btnH/2, { size: 9, color: '#fff', style: 'bold' });
        
        if (input.consumeTapInRegion(bx, by, btnW, btnH)) {
            save.gold += c.reward;
            c.claimed = true;
            writeSave(save);
            this.game.audio.play('victory');
            this._showClaim(`+${c.reward} Gold!`);
        }
      } else {
        r.drawText(`${c.reward}G`, W - 30, ay + itemH/2, { size: 11, color: '#ffaa00', align: 'right' });
      }

      currentY += itemH + 8;
    });
  }

  _showClaim(msg: any) {
    this.claimMessage = msg;
    this.claimTimer = 2000;
  }
}

export function hasDailyReward() {
  const save = loadSave() as any;
  if (!save.daily) return true;
  return (Date.now() - save.daily.lastClaim) >= 24 * 60 * 60 * 1000;
}

export function countUnclaimedAchievements() {
  const save = loadSave() as any;
  if (!save.achievements) save.achievements = [];
  return ACHIEVEMENTS.filter(a => a.check(save) && !save.achievements.includes(a.id)).length;
}
