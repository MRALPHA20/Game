// ── Gacha Scene — Shadow Summons with Pity System ──────────────

import { loadSave, writeSave, spendGems } from '../core/Save.js';
import { SKINS, TIERS, Skin } from '../data/Skins.js';
import { missions } from '../core/Missions.js';
import appReview from '../core/AppReview.js';

// Pull costs (gems)
const SINGLE_COST = 100;
const TEN_COST    = 900;   // 10% discount

// Base rates (out of 1.0)
const BASE_RATES: Record<string, number> = {
  LEGENDARY: 0.02,   // 2%
  EPIC:      0.08,   // 8%
  RARE:      0.28,   // 28%
  COMMON:    0.62,   // 62%
};

// Pity thresholds
const SOFT_PITY_START = 70;
const HARD_PITY       = 90;

// Wishlist subscreen
type SubScreen = 'pull' | 'wishlist';

export default class GachaScene {
  game: any;
  time: number;
  state: 'idle' | 'shaking' | 'reveal' | 'result';
  subScreen: SubScreen;
  timer: number;
  currentPull: Array<{ skin: Skin; isNew: boolean; tier: string }> | null;
  particles: any[];
  wishlistScroll: number;
  _ratesModal: boolean;
  dailyFreePullUsed: boolean = false;
  resultScroll: number = 0;

  constructor(game: any) {
    this.game     = game;
    this.time     = 0;
    this.state    = 'idle';
    this.subScreen = 'pull';
    this.timer    = 0;
    this.currentPull   = null;
    this.particles     = [];
    this.wishlistScroll = 0;
    this._ratesModal   = false;
    this.dailyFreePullUsed = false;
    this.resultScroll  = 0;
  }

  update(dt: number) {
    this.time  += dt;
    this.timer += dt;
    const r     = this.game.renderer;
    const input = this.game.input;
    const save  = loadSave() as any;

    r.drawRect(0, 0, r.W, r.H, '#07030f');
    this._drawBackground(r);

    // Back / escape
    if (input.consumeTapInRegion(10, 10, 80, 36) || input.isKeyJustPressed('Escape')) {
      if (this.subScreen === 'wishlist') { this.subScreen = 'pull'; return; }
      if (this.state === 'idle' || this.state === 'result') { this.game.changeScene('menu'); return; }
    }

    switch (this.state) {
      case 'idle':
        if (this.subScreen === 'wishlist') this._drawWishlist(r, input, save);
        else                               this._drawIdle(r, input, save);
        break;
      case 'shaking':
        this._drawShaking(r);
        if (this.timer > 1400) {
          this.state = 'reveal';
          this.timer = 0;
          this.game.audio.play('victory');
        }
        break;
      case 'reveal':
        this._drawReveal(r);
        if (this.timer > 900) { this.state = 'result'; this.timer = 0; }
        break;
      case 'result':
        this._drawResult(r, input, save);
        break;
    }

    this._updateParticles(dt);
    this._drawParticles(r);

    // Rates disclosure modal (drawn on top of everything)
    if (this._ratesModal) {
      this._drawRatesModal(r, input);
    }
  }

  // ── Background ──────────────────────────────────────────────
  _drawBackground(r: any) {
    const cx = r.W / 2, cy = r.H / 2;
    r.drawRadialGradientCircle(cx, cy, Math.min(r.W, r.H) * 0.45,
      ['rgba(80,30,180,0.25)', 'rgba(0,0,0,0)']);
  }

  // ── Idle / Pull Screen ───────────────────────────────────────
  _drawIdle(r: any, input: any, save: any) {
    const W = r.W, H = r.H;
    const pity = save.pityCount ?? 0;
    const wishlistId: string | null = save.wishlistSkin ?? null;
    const wishSkin = wishlistId ? SKINS.find(s => s.id === wishlistId) : null;

    r.drawText('SHADOW SUMMONS', W / 2, 52, { size: 26, color: '#bb99ff', style: 'bold', shadow: '#7700ff', shadowBlur: 14 });
    r.drawText(`GEMS: ${save.gems}`, W / 2, 84, { size: 13, color: '#00ffcc', font: 'monospace' });

    // Pity bar
    const barW = 220, barH = 8, bx = W / 2 - barW / 2, by = 96;
    const pityPct = Math.min(pity / HARD_PITY, 1);
    const barColor = pity >= SOFT_PITY_START ? '#ffcc00' : '#5544aa';
    r.drawRect(bx, by, barW, barH, '#222');
    r.drawRect(bx, by, barW * pityPct, barH, barColor);
    r.drawText(`PITY: ${pity}/${HARD_PITY}${pity >= SOFT_PITY_START ? ' ★' : ''}`, W / 2, by + 18, {
      size: 10, color: pity >= SOFT_PITY_START ? '#ffcc00' : '#8877cc', font: 'monospace',
    });

    // Wishlist indicator
    const wxBtn = W / 2 + 80, wyBtn = 44;
    r.drawRoundRect(wxBtn - 35, wyBtn - 14, 70, 26, 5, '#1a0a2a', '#9966ff', 0.8);
    r.drawText('WISHLIST', wxBtn, wyBtn, { size: 10, color: wishSkin ? '#ffcc00' : '#9966ff', style: 'bold' });
    if (wishSkin) r.drawText(`★ ${wishSkin.name}`, wxBtn, wyBtn + 14, { size: 8, color: '#ffcc00', font: 'monospace' });
    if (input.consumeTapInRegion(wxBtn - 35, wyBtn - 14, 70, 40)) {
      this.subScreen = 'wishlist';
      return;
    }

    // Orb / chest
    const cx = W / 2, oy = H * 0.42;
    const pulse = 1 + Math.sin(this.time * 0.004) * 0.06;
    r.drawCircle(cx, oy, 58 * pulse * r.scale, '#1a0a2a', 0.9);
    r.drawCircle(cx, oy, 50 * pulse * r.scale, '#2a0a4a', 0.9);
    r.drawText('?', cx, oy + 18, { size: 56, color: '#bb99ff', alpha: 0.6 + Math.sin(this.time * 0.004) * 0.25 });
    this._spawnParticles(cx, oy, '#aa88ff', 1);

    // Rates display + tappable disclosure button (Play Store requirement)
    r.drawText('2% LEGENDARY · 8% EPIC · 28% RARE · 62% COMMON', W / 2, oy + 78, {
      size: 8, color: '#776699', font: 'monospace',
    });
    const ratesBtnX = W / 2 - 50, ratesBtnY = oy + 86;
    r.drawRoundRect(ratesBtnX, ratesBtnY, 100, 20, 4, '#110a22', '#553388', 0.8);
    r.drawText('FULL ODDS INFO', W / 2, ratesBtnY + 12, { size: 7, color: '#9966ff', font: 'monospace' });
    if (input.consumeTapInRegion(ratesBtnX, ratesBtnY, 100, 20)) {
      this._showRatesDisclosure(r, W, H);
    }
    if (pity >= SOFT_PITY_START) {
      r.drawText('SOFT PITY ACTIVE — LEGENDARY RATE RISING!', W / 2, oy + 92, {
        size: 9, color: '#ffcc00', style: 'bold', font: 'monospace',
      });
    }

    // Featured banner hint
    const banner = save.featuredBanner as any;
    if (banner && banner.expiresAt > Date.now()) {
      const feat = SKINS.find(s => s.id === banner.skinId);
      if (feat) {
        r.drawText(`★ FEATURED: ${feat.name} — RATE UP ACTIVE ★`, W / 2, oy + 108, {
          size: 9, color: '#ffaa44', style: 'bold', font: 'monospace',
        });
      }
    }

    // Pull buttons
    const btnY = H - 75;
    const b1x  = W / 2 - 145, b2x = W / 2 + 5;
    const bW = 130, bH = 44;

    // 1-pull
    r.drawRoundRect(b1x, btnY, bW, bH, 7, '#22103a', '#bb99ff', 0.9);
    r.drawText('1 SUMMON', b1x + bW / 2, btnY + 13, { size: 13, color: '#fff', style: 'bold' });
    r.drawText(`${SINGLE_COST} GEMS`, b1x + bW / 2, btnY + 30, { size: 10, color: '#00ffcc' });

    // 10-pull
    r.drawRoundRect(b2x, btnY, bW, bH, 7, '#3a1028', '#ff99cc', 0.9);
    r.drawText('10 SUMMONS', b2x + bW / 2, btnY + 13, { size: 13, color: '#fff', style: 'bold' });
    r.drawText(`${TEN_COST} GEMS  (1 RARE+ GUARANTEED)`, b2x + bW / 2, btnY + 30, { size: 8, color: '#ffcc00' });

    if (input.consumeTapInRegion(b1x, btnY, bW, bH))  this._performPull(1, save);
    if (input.consumeTapInRegion(b2x, btnY, bW, bH))  this._performPull(10, save);

    // Daily free pull
    const today = new Date().toISOString().slice(0, 10);
    const freeAvailable = (save.dailyFreePull ?? '') !== today;
    const freeBtnY = btnY - 54;
    const freeBtnX = W / 2 - 80;
    r.drawRoundRect(freeBtnX, freeBtnY, 160, 40, 7, freeAvailable ? '#0a2a1a' : '#111', freeAvailable ? '#00ffaa' : '#333', 0.9);
    r.drawText(freeAvailable ? '🎁 FREE DAILY PULL' : 'FREE PULL — COME BACK TOMORROW', W / 2, freeBtnY + 22, {
      size: freeAvailable ? 11 : 9, color: freeAvailable ? '#00ffaa' : '#555', style: 'bold'
    });
    if (freeAvailable && input.consumeTapInRegion(freeBtnX, freeBtnY, 160, 40)) {
      const s = loadSave() as any;
      s.dailyFreePull = today;
      writeSave(s);
      this.state = 'shaking';
      this.timer = 0;
      this.currentPull = this._generatePulls(1);
      missions.recordPulls(1);
      this.game.audio.play('menuSelect');
    }

    r.drawText('< BACK', 46, 26, { size: 11, color: '#665588', font: 'monospace' });
  }

  // ── Wishlist Screen ──────────────────────────────────────────
  _drawWishlist(r: any, input: any, save: any) {
    const W = r.W, H = r.H;
    const legendaries = SKINS.filter(s => s.tier === 'LEGENDARY' && !s.iapOnly);
    r.drawText('★ WISHLIST — Pick 1 Legendary', W / 2, 46, { size: 18, color: '#ffcc00', style: 'bold' });
    r.drawText('Your wishlist skin has doubled legendary rate', W / 2, 68, { size: 10, color: '#aa9966', font: 'monospace' });

    const itemH = 52, cols = 3, padX = 20;
    const cardW = (W - padX * 2) / cols;
    const visibleRows = Math.floor((H - 120) / itemH);
    const maxScroll = Math.max(0, Math.ceil(legendaries.length / cols) - visibleRows);
    if (input.getSwipeDelta) {
      const sw = input.getSwipeDelta();
      if (sw && Math.abs(sw.y) > 5) this.wishlistScroll = Math.max(0, Math.min(maxScroll, this.wishlistScroll - sw.y / itemH));
    }

    const startRow = Math.floor(this.wishlistScroll);
    const startIdx = startRow * cols;

    for (let i = 0; i < visibleRows * cols; i++) {
      const idx = startIdx + i;
      if (idx >= legendaries.length) break;
      const skin = legendaries[idx];
      const col  = i % cols;
      const row  = Math.floor(i / cols);
      const cx   = padX + col * cardW + cardW / 2;
      const cy   = 100 + row * itemH;
      const selected = save.wishlistSkin === skin.id;
      const border = selected ? '#ffcc00' : '#553388';
      r.drawRoundRect(cx - cardW / 2 + 4, cy, cardW - 8, itemH - 6, 6, selected ? '#2a2000' : '#110a22', border, 0.95);
      r.drawText(skin.name, cx, cy + 16, { size: 10, color: selected ? '#ffcc00' : '#ccaaff', style: 'bold' });
      r.drawText(skin.passive.name, cx, cy + 30, { size: 8, color: '#887799', font: 'monospace' });
      if (selected) r.drawText('★ ACTIVE', cx, cy + 43, { size: 8, color: '#ffcc00' });
      if (input.consumeTapInRegion(cx - cardW / 2 + 4, cy, cardW - 8, itemH - 6)) {
        const s = loadSave() as any;
        s.wishlistSkin = selected ? null : skin.id;
        writeSave(s);
      }
    }

    r.drawText('< BACK', 46, 26, { size: 11, color: '#665588', font: 'monospace' });
  }

  // ── Pull Logic ───────────────────────────────────────────────
  _performPull(count: number, save: any) {
    const cost = count === 1 ? SINGLE_COST : TEN_COST;
    if (!spendGems(cost)) {
      this.game.audio.play('error');
      return;
    }
    this.game.audio.play('menuSelect');
    this.state = 'shaking';
    this.timer = 0;
    this.currentPull = this._generatePulls(count);
    missions.recordPulls(count);
  }

  _generatePulls(count: number): Array<{ skin: Skin; isNew: boolean; tier: string }> {
    const results: Array<{ skin: Skin; isNew: boolean; tier: string }> = [];
    const pool  = SKINS.filter(s => s.tier !== 'DEFAULT' && !s.iapOnly);
    const save  = loadSave() as any;
    const featured: string | null = save.featuredBanner?.expiresAt > Date.now() ? save.featuredBanner.skinId : null;
    const wishlist: string | null = save.wishlistSkin ?? null;

    let hasRarePlus = false;

    for (let i = 0; i < count; i++) {
      // On last slot of 10-pull, guarantee Rare+ if none landed yet
      const forceRarePlus = (count === 10 && i === 9 && !hasRarePlus);
      const tier = this._rollTier(save.pityCount ?? 0, forceRarePlus, featured, wishlist);

      if (tier === 'LEGENDARY' || tier === 'EPIC' || tier === 'RARE') hasRarePlus = true;

      // Increment pity; reset on legendary
      save.pityCount = (save.pityCount ?? 0) + 1;
      if (tier === 'LEGENDARY') save.pityCount = 0;

      // Build tier pool; apply wishlist / featured rate-up inside legendary pool
      let tierPool = pool.filter(s => s.tier === tier);
      if (!tierPool.length) tierPool = pool.filter(s => s.tier === 'COMMON');

      let skin: Skin;
      if (tier === 'LEGENDARY' && tierPool.length) {
        // Wishlist doubles rate; featured gives 50% of legendary chance to featured skin
        const wishSkin = wishlist ? tierPool.find(s => s.id === wishlist) : null;
        const featSkin = featured ? tierPool.find(s => s.id === featured) : null;
        const roll2 = Math.random();
        if (wishSkin && roll2 < 0.5) skin = wishSkin;
        else if (featSkin && roll2 < 0.75) skin = featSkin;
        else skin = tierPool[Math.floor(Math.random() * tierPool.length)];
      } else {
        skin = tierPool[Math.floor(Math.random() * tierPool.length)];
      }

      let isNew = false;
      if (!save.ownedSkins.includes(skin.id)) {
        save.ownedSkins.push(skin.id);
        isNew = true;
      } else {
        const refunds: Record<string, number> = { COMMON: 100, RARE: 350, EPIC: 1200, LEGENDARY: 3000 };
        save.gold += refunds[tier] ?? 100;
      }
      results.push({ skin, isNew, tier });
      if (isNew) {
        if (!save.newSkins) save.newSkins = [];
        if (!save.newSkins.includes(skin.id)) save.newSkins.push(skin.id);
      }
    }

    writeSave(save);
    missions.recordSkinCollection();

    // Trigger review prompt on first-ever legendary pull — high positive moment
    const hasLegendary = results.some(r => r.tier === 'LEGENDARY');
    if (hasLegendary) {
      appReview.requestReview('first_legendary_pull');
    }

    return results;
  }

  _rollTier(pity: number, forceRarePlus: boolean, featured: string | null, wishlist: string | null): string {
    if (pity >= HARD_PITY - 1) return 'LEGENDARY'; // Hard pity

    let legRate = BASE_RATES.LEGENDARY;
    if (pity >= SOFT_PITY_START) {
      // Rate climbs linearly from 2% to 100% between pull 70 and 90
      const progress = (pity - SOFT_PITY_START) / (HARD_PITY - SOFT_PITY_START);
      legRate = BASE_RATES.LEGENDARY + (1 - BASE_RATES.LEGENDARY) * progress;
    }
    // Wishlist doubles the legendary rate (capped at 1.0 during soft pity ramp)
    if (wishlist) legRate = Math.min(legRate * 2, 1.0);

    const roll = Math.random();
    if (roll < legRate) return 'LEGENDARY';
    if (roll < legRate + BASE_RATES.EPIC) return 'EPIC';
    if (roll < legRate + BASE_RATES.EPIC + BASE_RATES.RARE) return 'RARE';
    if (forceRarePlus) return 'RARE';
    return 'COMMON';
  }

  // ── Shaking / Reveal ─────────────────────────────────────────
  _drawShaking(r: any) {
    const shake = Math.sin(this.time * 0.06) * 6;
    const W = r.W, H = r.H;
    const cx = W / 2 + shake, cy = H / 2;
    r.drawCircle(cx, cy, 62 * r.scale, '#2a0a4a', 0.95);
    r.drawText('?', cx, cy + 20, { size: 60, color: '#cc99ff', alpha: 0.7 });
    this._spawnParticles(W / 2, H / 2, '#aa88ff', 3);
  }

  _drawReveal(r: any) {
    const W = r.W, H = r.H;
    const alpha = Math.min(1, this.timer / 600);
    r.drawRect(0, 0, W, H, `rgba(255,255,255,${alpha})`);
  }

  // ── Result Screen ────────────────────────────────────────────
  _drawResult(r: any, input: any, save: any) {
    const W = r.W, H = r.H;
    if (!this.currentPull?.length) { this.state = 'idle'; return; }

    const rank: Record<string, number> = { LEGENDARY: 4, EPIC: 3, RARE: 2, COMMON: 1 };
    const pull  = this.currentPull.reduce((a, b) => rank[b.tier] > rank[a.tier] ? b : a);
    const skin  = pull.skin;
    const tier  = (TIERS as any)[pull.tier];
    const count = this.currentPull.length;
    const newCount = this.currentPull.filter(p => p.isNew).length;

    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.92)');

    const cx = W / 2, cy = H / 2 - 30;
    r.drawRadialGradientCircle(cx, cy, 160, [tier.color + '44', 'transparent']);

    r.drawText(pull.tier, cx, cy - 125, { size: 16, color: tier.color, style: 'bold' });
    r.drawText(skin.name, cx, cy - 98, { size: 26, color: '#ffffff', style: 'bold', shadow: tier.color, shadowBlur: 10 });
    r.drawText(`"${skin.title}"`, cx, cy - 74, { size: 12, color: tier.color, font: 'monospace' });

    if (pull.isNew) {
      r.drawText('✦ NEW CHARACTER UNLOCKED ✦', cx, cy - 52, { size: 11, color: '#00ffaa', style: 'bold' });
    } else {
      const refund = ({ COMMON: 100, RARE: 350, EPIC: 1200, LEGENDARY: 3000 } as any)[pull.tier];
      r.drawText(`DUPLICATE  ·  +${refund} Gold Refund`, cx, cy - 52, { size: 11, color: '#888888' });
    }

    r.drawText(skin.passive.name + ': ' + skin.passive.desc, cx, cy + 60, {
      size: 9, color: '#aaaacc', font: 'monospace', maxWidth: 280,
    });

    if (count > 1) {
      r.drawText(`${count}-PULL RESULTS  ·  ${newCount} NEW  ·  ${count - newCount} DUPLICATE`, cx, cy + 90, {
        size: 10, color: '#ffcc66', font: 'monospace',
      });
      // Update scroll based on drag input
      this.resultScroll = Math.max(
        0,
        Math.min(
          (this.currentPull.length - 5) * 55,
          this.resultScroll - (input.dragDeltaY || 0)
        )
      );
      // Mini grid of all pulled skins (scrollable when > 5 results)
      this.currentPull.forEach((p, i) => {
        const col = i % 5, row = Math.floor(i / 5);
        const px = cx - 100 + col * 44;
        const py = cy + 110 + row * 28 - this.resultScroll;
        const c = (TIERS as any)[p.tier].color;
        r.drawRoundRect(px, py, 38, 22, 3, '#111', c, 0.85);
        r.drawText(p.skin.name.split(' ')[0], px + 19, py + 13, { size: 7, color: p.isNew ? '#fff' : '#666' });
      });
    }

    // Pity display
    const newPity = save.pityCount ?? 0;
    r.drawText(`Pity after pull: ${newPity}/${HARD_PITY}`, cx, H - 115, {
      size: 9, color: newPity >= SOFT_PITY_START ? '#ffcc00' : '#554488', font: 'monospace',
    });

    r.drawRoundRect(cx - 65, H - 90, 130, 38, 6, '#221133', '#ffffff', 0.9);
    r.drawText('CONTINUE', cx, H - 70, { size: 13, color: '#fff' });

    if (input.consumeTapInRegion(cx - 65, H - 90, 130, 38)) {
      this.state = 'idle';
      this.timer = 0;
      this.resultScroll = 0;
    }
  }

  // ── Rates Disclosure (Play Store / App Store requirement) ────
  _showRatesDisclosure(_r: any, _W: number, _H: number) {
    this._ratesModal = true;
  }

  _drawRatesModal(r: any, input: any) {
    const W = r.W, H = r.H;
    const mW = Math.min(W - 40, 360), mH = 280;
    const mx = W / 2 - mW / 2, my = H / 2 - mH / 2;

    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.75)');
    r.drawRoundRect(mx, my, mW, mH, 10, '#0d0820', '#9966ff', 1);

    r.drawText('DROP RATES', W / 2, my + 22, { size: 16, color: '#bb99ff', style: 'bold' });
    r.drawText('All rates are per individual pull', W / 2, my + 40, { size: 8, color: '#887799', font: 'monospace' });

    const lines = [
      { label: 'COMMON',    rate: '62.00%', color: '#88cc88' },
      { label: 'RARE',      rate: '28.00%', color: '#4488ff' },
      { label: 'EPIC',      rate: '8.00%',  color: '#cc44ff' },
      { label: 'LEGENDARY', rate: '2.00%',  color: '#ffaa00' },
    ];
    lines.forEach((l, i) => {
      const ly = my + 68 + i * 30;
      r.drawRect(mx + 20, ly - 10, mW - 40, 26, 'rgba(255,255,255,0.04)');
      r.drawText(l.label, mx + 60, ly + 8, { size: 11, color: l.color, style: 'bold', align: 'left' });
      r.drawText(l.rate, mx + mW - 60, ly + 8, { size: 11, color: l.color, align: 'right' });
    });

    const notes = [
      'Soft pity begins at pull 70 — legendary rate rises linearly.',
      'Hard pity: guaranteed legendary at pull 90.',
      '10-pull guarantees at least 1 Rare or better.',
      'Wishlist skin: 2× legendary pull rate toward chosen skin.',
    ];
    notes.forEach((n, i) => {
      r.drawText('• ' + n, W / 2, my + 192 + i * 16, {
        size: 7, color: '#776699', font: 'monospace', maxWidth: mW - 40,
      });
    });

    // Close button
    const closeY = my + mH - 36;
    r.drawRoundRect(W / 2 - 50, closeY, 100, 28, 6, '#221133', '#9966ff', 0.9);
    r.drawText('CLOSE', W / 2, closeY + 16, { size: 11, color: '#bb99ff' });
    if (input.consumeTapInRegion(W / 2 - 50, closeY, 100, 28) || input.isKeyJustPressed('Escape')) {
      this._ratesModal = false;
    }
  }

  // ── Particles ────────────────────────────────────────────────
  _updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x   += p.vx * dt / 1000;
      p.y   += p.vy * dt / 1000;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  }
  _drawParticles(r: any) {
    this.particles.forEach(p => {
      r.drawRect(p.x, p.y, p.size, p.size, p.color, Math.max(0, p.life / 1000));
    });
  }
  _spawnParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 220,
        vy: (Math.random() - 0.5) * 220,
        size: 2 + Math.random() * 4,
        color,
        life: 900 + Math.random() * 400,
      });
    }
  }
}
