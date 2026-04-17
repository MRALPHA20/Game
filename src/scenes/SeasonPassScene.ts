// ── Season Pass Scene — Shadow Ronin ────────────────────────────

import { loadSave, writeSave, addGems, addGold } from '../core/Save.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';

const MAX_LEVEL    = 30;
const XP_PER_LEVEL = 1000;
const PREMIUM_COST = 800; // gems

// ── Reward definitions (index = level 1–30, index 0 unused) ─────
interface Reward { type: 'gold' | 'gems' | 'title'; value: number | string; label: string }

const FREE_TRACK: Array<Reward | null> = [
  null,
  { type: 'gold',  value: 300,              label: '300G'  },  // 1
  null,                                                          // 2
  null,                                                          // 3
  null,                                                          // 4
  { type: 'gems',  value: 5,                label: '5♦'    },  // 5
  null,                                                          // 6
  null,                                                          // 7
  null,                                                          // 8
  null,                                                          // 9
  { type: 'gold',  value: 1000,             label: '1kG'   },  // 10
  null,                                                          // 11
  null,                                                          // 12
  null,                                                          // 13
  null,                                                          // 14
  { type: 'gems',  value: 10,               label: '10♦'   },  // 15
  null,                                                          // 16
  null,                                                          // 17
  null,                                                          // 18
  null,                                                          // 19
  { type: 'gold',  value: 3000,             label: '3kG'   },  // 20
  null,                                                          // 21
  null,                                                          // 22
  null,                                                          // 23
  null,                                                          // 24
  { type: 'gems',  value: 20,               label: '20♦'   },  // 25
  null,                                                          // 26
  null,                                                          // 27
  null,                                                          // 28
  null,                                                          // 29
  { type: 'gems',  value: 50,               label: '50♦'   },  // 30
];

const PREMIUM_TRACK: Array<Reward | null> = [
  null,
  { type: 'gems',  value: 10,               label: '10♦'   },  // 1
  { type: 'gold',  value: 500,              label: '500G'  },  // 2
  { type: 'gems',  value: 5,                label: '5♦'    },  // 3
  { type: 'gold',  value: 500,              label: '500G'  },  // 4
  { type: 'gems',  value: 15,               label: '15♦'   },  // 5
  { type: 'gold',  value: 800,              label: '800G'  },  // 6
  { type: 'gems',  value: 8,                label: '8♦'    },  // 7
  { type: 'gold',  value: 800,              label: '800G'  },  // 8
  { type: 'gems',  value: 8,                label: '8♦'    },  // 9
  { type: 'gems',  value: 25,               label: '25♦'   },  // 10
  { type: 'gold',  value: 1200,             label: '1.2kG' },  // 11
  { type: 'gems',  value: 10,               label: '10♦'   },  // 12
  { type: 'gold',  value: 1200,             label: '1.2kG' },  // 13
  { type: 'gems',  value: 10,               label: '10♦'   },  // 14
  { type: 'gems',  value: 30,               label: '30♦'   },  // 15
  { type: 'gold',  value: 2000,             label: '2kG'   },  // 16
  { type: 'gems',  value: 15,               label: '15♦'   },  // 17
  { type: 'gold',  value: 2000,             label: '2kG'   },  // 18
  { type: 'gems',  value: 15,               label: '15♦'   },  // 19
  { type: 'gems',  value: 50,               label: '50♦'   },  // 20
  { type: 'gold',  value: 3000,             label: '3kG'   },  // 21
  { type: 'gems',  value: 20,               label: '20♦'   },  // 22
  { type: 'gold',  value: 3000,             label: '3kG'   },  // 23
  { type: 'gems',  value: 20,               label: '20♦'   },  // 24
  { type: 'gems',  value: 75,               label: '75♦'   },  // 25
  { type: 'gold',  value: 5000,             label: '5kG'   },  // 26
  { type: 'gems',  value: 30,               label: '30♦'   },  // 27
  { type: 'gold',  value: 5000,             label: '5kG'   },  // 28
  { type: 'title', value: 'Season Veteran', label: 'Title' },  // 29
  { type: 'gems',  value: 100,              label: '100♦'  },  // 30
];

// ── Key for tracking which reward was already claimed ────────────
// encodes (level, track) as level + (isPremium ? 100 : 0)
function claimKey(level: number, isPremium: boolean): number {
  return isPremium ? level + 100 : level;
}

export default class SeasonPassScene {
  game: any;

  /** Horizontal scroll offset (in level-column units, float) */
  private _scroll: number = 0;
  private _toast: string | null = null;
  private _toastTimer: number = 0;

  constructor(game: any) {
    this.game = game;
    // Scroll to show the player's current level column
    const save = loadSave() as any;
    const lvl = Math.max(0, (save.seasonPass?.level ?? 0));
    const cellW = 60;
    const visibleCols = 8; // rough default
    this._scroll = Math.max(0, lvl - Math.floor(visibleCols / 2));
  }

  // ── Grant a reward and persist ───────────────────────────────
  _claimReward(level: number, isPremium: boolean) {
    const save = loadSave() as any;
    const sp = save.seasonPass;
    if (!sp) return;

    // Guard: already claimed?
    if (sp.claimedLevels.includes(claimKey(level, isPremium))) return;

    const reward = isPremium ? PREMIUM_TRACK[level] : FREE_TRACK[level];
    if (!reward) return;

    // Apply reward
    if (reward.type === 'gold') {
      addGold(reward.value as number);
    } else if (reward.type === 'gems') {
      addGems(reward.value as number);
    } else if (reward.type === 'title') {
      const s2 = loadSave() as any;
      if (!s2.titles) s2.titles = [];
      if (!s2.titles.includes(reward.value)) {
        s2.titles.push(reward.value);
        writeSave(s2);
      }
    }

    // Mark claimed
    const s3 = loadSave() as any;
    s3.seasonPass.claimedLevels.push(claimKey(level, isPremium));
    writeSave(s3);

    this._toast = `Claimed: ${reward.label}!`;
    this._toastTimer = 2200;
    this.game.audio.play('victory');
  }

  update(dt: number) {
    const r: Renderer   = this.game.renderer;
    const input: Input  = this.game.input;
    const W = r.W, H = r.H;

    if (this._toastTimer > 0) this._toastTimer -= dt;

    // Background
    r.drawRect(0, 0, W, H, '#060410');

    const save = loadSave() as any;
    const sp    = save.seasonPass ?? { season: 1, tier: 'free', level: 0, xp: 0, claimedLevels: [] };
    const passXp: number  = save.passXp ?? 0;
    const currentLevel: number = sp.level ?? 0;
    const isPremium: boolean   = sp.tier === 'premium';
    const claimed: number[]    = sp.claimedLevels ?? [];

    // ── Header ───────────────────────────────────────────────────
    r.drawText(`SEASON ${sp.season} PASS`, W / 2, 28, {
      size: 20, color: '#ffcc00', style: 'bold', shadow: '#aa6600', shadowBlur: 8,
    });

    // Tier badge
    const badgeColor = isPremium ? '#ffaa44' : '#88aacc';
    const badgeLabel = isPremium ? 'PREMIUM' : 'FREE';
    r.drawRoundRect(W / 2 - 35, 38, 70, 20, 4, isPremium ? '#331100' : '#0a1022', badgeColor, 0.9);
    r.drawText(badgeLabel, W / 2, 50, { size: 9, color: badgeColor, style: 'bold' });

    // XP bar
    const xpBarW = Math.min(W - 80, 400), xpBarH = 10;
    const xpBx = W / 2 - xpBarW / 2, xpBy = 68;
    const xpFrac = currentLevel >= MAX_LEVEL ? 1 : (passXp % XP_PER_LEVEL) / XP_PER_LEVEL;
    r.drawRect(xpBx, xpBy, xpBarW, xpBarH, '#222');
    r.drawRect(xpBx, xpBy, xpBarW * xpFrac, xpBarH, '#8866ff');
    r.drawText(
      currentLevel >= MAX_LEVEL
        ? `LVL ${MAX_LEVEL} MAX`
        : `LVL ${currentLevel}  ·  ${passXp % XP_PER_LEVEL} / ${XP_PER_LEVEL} XP to next`,
      W / 2, xpBy + 22, { size: 9, color: '#aa88ff', font: 'monospace' },
    );

    // Gems display
    r.drawText(`GEMS: ${save.gems}`, W / 2 + 160, 28, { size: 10, color: '#00ffcc', font: 'monospace' });

    // ── Reward Grid ──────────────────────────────────────────────
    const gridTop = 100;
    const cellW   = Math.floor((W - 80) / 8); // ~8 visible at once
    const premH   = 56; // premium row height
    const levelH  = 20; // level number strip
    const freeH   = 56; // free row height
    const totalCols = MAX_LEVEL;

    // Scroll left/right via drag
    const drag = input.dragDeltaX ?? 0;
    if (Math.abs(drag) > 0.5) {
      this._scroll -= drag / cellW;
      this._scroll = Math.max(0, Math.min(totalCols - 8, this._scroll));
    }

    // Left / Right arrow tap areas
    if (input.consumeTapInRegion(0, gridTop, 38, premH + levelH + freeH)) {
      this._scroll = Math.max(0, this._scroll - 3);
    }
    if (input.consumeTapInRegion(W - 38, gridTop, 38, premH + levelH + freeH)) {
      this._scroll = Math.min(totalCols - 8, this._scroll + 3);
    }

    r.drawText('<', 19, gridTop + (premH + levelH + freeH) / 2, { size: 16, color: '#667799' });
    r.drawText('>', W - 19, gridTop + (premH + levelH + freeH) / 2, { size: 16, color: '#667799' });

    const startCol = Math.floor(this._scroll);
    const offsetPx = -(this._scroll - startCol) * cellW;
    const startX   = 40 + offsetPx;

    for (let i = 0; i <= 9; i++) {
      const col   = startCol + i;
      if (col < 1 || col > MAX_LEVEL) continue;
      const cx    = startX + i * cellW + cellW / 2;
      const isUnlocked = col <= currentLevel;

      // ── Premium row ──────────────────────────────────────────
      const premReward  = PREMIUM_TRACK[col];
      const premClaimed = claimed.includes(claimKey(col, true));
      const premY       = gridTop;

      const premBg = isPremium
        ? (premClaimed ? '#1a1000' : isUnlocked ? '#2a1800' : '#110a00')
        : '#0a0a0a';
      const premBorder = isPremium
        ? (premClaimed ? '#443300' : isUnlocked ? '#ffcc00' : '#443300')
        : '#333333';
      r.drawRoundRect(cx - cellW / 2 + 2, premY, cellW - 4, premH, 5, premBg, premBorder, 0.95);

      if (!isPremium) {
        r.drawText('LOCK', cx, premY + premH / 2, { size: 7, color: '#444444' });
      } else if (premReward) {
        const textCol = premClaimed ? '#665500' : isUnlocked ? '#ffdd88' : '#665500';
        r.drawText(premReward.label, cx, premY + 22, { size: 9, color: textCol, style: 'bold' });
        if (premClaimed) {
          r.drawText('CLAIMED', cx, premY + 40, { size: 7, color: '#665500' });
        } else if (isUnlocked) {
          r.drawText('TAP', cx, premY + 40, { size: 7, color: '#ffcc00', style: 'bold' });
          if (input.consumeTapInRegion(cx - cellW / 2 + 2, premY, cellW - 4, premH)) {
            this._claimReward(col, true);
          }
        }
      } else {
        r.drawText('—', cx, premY + premH / 2, { size: 10, color: '#333333' });
      }

      // ── Level strip ──────────────────────────────────────────
      const lvlY = gridTop + premH;
      const lvlBg = isUnlocked ? '#222244' : '#111122';
      r.drawRect(cx - cellW / 2, lvlY, cellW, levelH, lvlBg);
      r.drawText(`${col}`, cx, lvlY + 13, {
        size: 9, color: isUnlocked ? '#ffffff' : '#444466',
        style: col === currentLevel ? 'bold' : 'normal',
      });
      // active level indicator
      if (col === currentLevel) {
        r.drawRect(cx - cellW / 2, lvlY, cellW, 2, '#8866ff');
      }

      // ── Free row ─────────────────────────────────────────────
      const freeReward  = FREE_TRACK[col];
      const freeClaimed = claimed.includes(claimKey(col, false));
      const freeY       = gridTop + premH + levelH;

      const freeBg     = freeClaimed ? '#0a1400' : isUnlocked ? '#0d2000' : '#0a0a0a';
      const freeBorder = freeClaimed ? '#224400' : isUnlocked ? '#44cc44' : '#224400';
      r.drawRoundRect(cx - cellW / 2 + 2, freeY, cellW - 4, freeH, 5, freeBg, freeBorder, 0.95);

      if (freeReward) {
        const textCol = freeClaimed ? '#224400' : isUnlocked ? '#88ff88' : '#334433';
        r.drawText(freeReward.label, cx, freeY + 22, { size: 9, color: textCol, style: 'bold' });
        if (freeClaimed) {
          r.drawText('CLAIMED', cx, freeY + 40, { size: 7, color: '#224400' });
        } else if (isUnlocked) {
          r.drawText('TAP', cx, freeY + 40, { size: 7, color: '#44ff44', style: 'bold' });
          if (input.consumeTapInRegion(cx - cellW / 2 + 2, freeY, cellW - 4, freeH)) {
            this._claimReward(col, false);
          }
        }
      } else {
        r.drawText('—', cx, freeY + freeH / 2, { size: 10, color: '#222222' });
      }
    }

    // Row labels (left side)
    const labelX = 36;
    r.drawText('PREMIUM', labelX, gridTop + premH / 2, { size: 7, color: '#ffcc00', align: 'center' });
    r.drawText('FREE',    labelX, gridTop + premH + levelH + freeH / 2, { size: 7, color: '#44cc44', align: 'center' });

    // ── Bottom bar ───────────────────────────────────────────────
    const botY = gridTop + premH + levelH + freeH + 18;

    if (!isPremium) {
      // Upgrade button
      const upW = 200, upH = 40;
      const upX = W / 2 - upW / 2;
      r.drawRoundRect(upX, botY, upW, upH, 8, '#331100', '#ffcc00', 1);
      r.drawText(`UPGRADE — ${PREMIUM_COST} GEMS`, W / 2, botY + 21, {
        size: 11, color: '#ffcc00', style: 'bold',
      });
      if (input.consumeTapInRegion(upX, botY, upW, upH)) {
        this._buyPremium(save);
      }
    } else {
      r.drawText('PREMIUM ACTIVE — Claim all rewards above!', W / 2, botY + 18, {
        size: 10, color: '#ffcc00', font: 'monospace',
      });
    }

    // Back button
    const backY = H - 38;
    r.drawRoundRect(W / 2 - 60, backY, 120, 32, 6, '#110022', '#7755aa', 0.9);
    r.drawText('< BACK', W / 2, backY + 17, { size: 12, color: '#aa88dd' });
    if (input.consumeTapInRegion(W / 2 - 60, backY, 120, 32) || input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu');
      return;
    }

    // Toast
    if (this._toastTimer > 0 && this._toast) {
      const alpha = Math.min(1, this._toastTimer / 400);
      r.drawText(this._toast, W / 2, H / 2 - 20, {
        size: 18, color: '#00ffcc', style: 'bold', alpha, shadow: '#000', shadowBlur: 8,
      });
    }
  }

  _buyPremium(save: any) {
    if (save.gems < PREMIUM_COST) {
      this._toast = 'Not enough Gems!';
      this._toastTimer = 2000;
      this.game.audio.play('error');
      return;
    }
    const s = loadSave() as any;
    s.gems -= PREMIUM_COST;
    s.seasonPass.tier = 'premium';
    writeSave(s);
    this._toast = 'Premium Pass Activated!';
    this._toastTimer = 2500;
    this.game.audio.play('victory');
  }
}
