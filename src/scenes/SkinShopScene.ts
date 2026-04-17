// ── Skin Shop / Gallery Scene ───────────────────────────────────
// Browse, preview, buy, and equip skins with tier-based visual styling

import { SKINS, TIERS, getSkinById, getTierInfo, applySkinStats } from '../data/Skins.js';
import { loadSave, writeSave } from '../core/Save.js';
import Skeleton from '../fighter/Skeleton.js';
import iap from '../core/IAP.js';
import { missions } from '../core/Missions.js';

export default class SkinShopScene {
  game: any;
  time: number;
  selected: number;
  scroll: number;
  tab: string;
  message: string | null;
  messageTimer: number;
  messageColor: string;
  previewSkeleton: Skeleton;
  scrollY: number;
  targetScrollY: number;

  constructor(game: any) {
    this.game = game;
    this.time = 0;
    this.selected = 0;
    this.scroll = 0;
    this.tab = 'ALL'; // ALL, DEFAULT, COMMON, RARE, EPIC, LEGENDARY, OWNED
    this.message = null;
    this.messageTimer = 0;
    this.messageColor = '#44aa33';

    this.scrollY = 0;
    this.targetScrollY = 0;

    // Preview skeleton
    this.previewSkeleton = new Skeleton();
    this._updatePreview();
  }

  _getFilteredSkins() {
    const save = loadSave();
    if (this.tab === 'ALL') return SKINS;
    if (this.tab === 'OWNED') return SKINS.filter(s => s.free || (save.ownedSkins || []).includes(s.id));
    // Check if tab matches a category
    const categories = ['HERO', 'VILLAIN', 'ANIME', 'LEGEND'];
    if (categories.includes(this.tab)) return SKINS.filter(s => s.category === this.tab);
    // Otherwise filter by tier
    return SKINS.filter(s => s.tier === this.tab);
  }

  _updatePreview() {
    const skins = this._getFilteredSkins();
    const skin = skins[this.selected] || SKINS[0];
    this.previewSkeleton.weapon = skin.weapon as any;
  }

  update(dt: number) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;
    const save = loadSave();
    const ownedSkins = save.ownedSkins || [];
    const allOwned = (save as any).allSkinsUnlocked || !!save.premiumUnlocked;
    const equippedSkin = save.selectedSkin || 'ronin';

    r.drawRect(0, 0, W, H, '#080508');

    // Title
    r.drawText('SKIN GALLERY', W / 2, 25, {
      size: 20, color: '#ffaa33', style: 'bold', font: 'monospace',
      shadow: '#ff6600', shadowBlur: 8,
    });
    r.drawText(`Gold: ${save.gold}`, W / 2, 46, {
      size: 12, color: '#ffcc44', font: 'monospace',
    });

    // Back
    r.drawRoundRect(10, 10, 70, 30, 4, '#1a1008', '#664400', 0.7);
    r.drawText('< BACK', 45, 25, { size: 10, color: '#cc8844', font: 'monospace' });
    if (input.consumeTapInRegion(10, 10, 70, 30) || input.isKeyJustPressed('Escape')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('menu'); return;
    }

    // ── Category tabs ──
    const tabs = ['ALL', 'OWNED', 'HERO', 'VILLAIN', 'ANIME', 'LEGEND'];
    const tabW = Math.min(80, (W - 20) / tabs.length);
    const tabY = 58;

    tabs.forEach((t, i) => {
      const tx = 10 + i * (tabW + 3);
      const active = this.tab === t;
      const col = t === 'HERO' ? '#4488ff' : t === 'VILLAIN' ? '#ff3333' : t === 'ANIME' ? '#ffaa00' : t === 'LEGEND' ? '#cc44ff' : '#cccccc';
      r.drawRoundRect(tx, tabY, tabW, 22, 3,
        active ? '#1a1515' : '#0a0808',
        active ? col : '#333', active ? 1 : 0.5);
      r.drawText(t, tx + tabW / 2, tabY + 11, {
        size: 8, color: active ? col : '#666', font: 'monospace',
      });
      if (input.consumeTapInRegion(tx, tabY, tabW, 22)) {
        this.game.audio.play('menuSelect');
        this.tab = t;
        this.selected = 0;
        this.scroll = 0;
        this.targetScrollY = 0;
        this.scrollY = 0;
        this._updatePreview();
      }
    });

    // ── Skin cards (left side) ──
    const skins = this._getFilteredSkins();
    const cardW = Math.min(220, W * 0.45);
    const cardH = 52;
    const listX = 10;
    const listY = tabY + 32;
    const listH = H - listY - 10;

    // Scrolling logic
    if (input.isDragging() && input.mouseX < listX + cardW + 20) {
      this.targetScrollY += (input.dragDeltaY as number);
    }
    if (input.wheelDeltaY !== 0 && input.mouseX < listX + cardW + 20) {
      this.targetScrollY -= (input.wheelDeltaY as number);
    }

    const totalListH = skins.length * (cardH + 4);
    const maxScrollY = Math.max(0, totalListH - listH);
    this.targetScrollY = Math.max(-maxScrollY, Math.min(0, this.targetScrollY));
    this.scrollY += (this.targetScrollY - this.scrollY) * 0.1;

    // Auto-scroll to keep selection in view if changed via keyboard
    if (input.isKeyJustPressed('ArrowDown') || input.isKeyJustPressed('ArrowUp')) {
      const selY = this.selected * (cardH + 4);
      if (selY < -this.targetScrollY) this.targetScrollY = -selY;
      if (selY + cardH > -this.targetScrollY + listH) this.targetScrollY = -(selY + cardH - listH);
    }

    r.beginClip(listX, listY, cardW, listH);
    r.translate(0, this.scrollY);

    skins.forEach((skin: any, i: number) => {
      const tier = getTierInfo(skin.tier);
      const cy = listY + i * (cardH + 4);
      
      // Culling
      if (cy + cardH + this.scrollY < listY || cy + this.scrollY > listY + listH) return;

      const isSelected = i === this.selected;
      const isOwned = skin.free || allOwned || ownedSkins.includes(skin.id);
      const isEquipped = equippedSkin === skin.id;

      // Card
      r.drawRoundRect(listX, cy, cardW, cardH, 5,
        isSelected ? tier.bgColor : '#0a0808',
        isSelected ? tier.color : (isOwned ? '#444' : '#222'),
        isOwned ? 0.9 : 0.5);

      // Tier bar
      r.drawRect(listX + 2, cy + 2, 3, cardH - 4, tier.color, 0.8);

      // Name
      r.drawText(skin.name, listX + 14, cy + 14, {
        size: 11, color: isOwned ? tier.color : '#555',
        style: 'bold', font: 'monospace', align: 'left',
      });

      // Title & tier
      r.drawText(`${skin.title}  |  ${tier.name}`, listX + 14, cy + 30, {
        size: 8, color: '#666', font: 'monospace', align: 'left',
      });

      // Status
      if (isEquipped) {
        r.drawText('ACTIVE', listX + cardW - 10, cy + 14, {
          size: 8, color: '#44ff44', font: 'monospace', align: 'right',
        });
      } else if (isOwned) {
        r.drawText('OWNED', listX + cardW - 10, cy + 14, {
          size: 8, color: '#888', font: 'monospace', align: 'right',
        });
      } else if (skin.iapOnly) {
        r.drawText(skin.iapPrice || '$$$', listX + cardW - 10, cy + 14, {
          size: 8, color: '#ffaa00', font: 'monospace', align: 'right',
        });
      } else {
        r.drawText(`${skin.cost}g`, listX + cardW - 10, cy + 14, {
          size: 8, color: save.gold >= skin.cost ? '#ffcc44' : '#553322', font: 'monospace', align: 'right',
        });
      }

      // Cost bar for non-owned
      if (!isOwned && !skin.iapOnly && skin.cost > 0) {
        const pct = Math.min(1, save.gold / skin.cost);
        r.drawBar(listX + 14, cy + 40, cardW - 30, 5, pct, tier.color, 'rgba(0,0,0,0.3)');
      }

      // NEW badge for recently obtained skins
      const newSkins = (save as any).newSkins || [];
      if (newSkins.includes(skin.id)) {
        // Draw NEW badge in top-right corner of card
        r.drawCircle(listX + cardW - 8, cy + 8, 10, '#ff3366', 1);
        r.drawText('NEW', listX + cardW - 8, cy + 12, { size: 6, color: '#fff', style: 'bold' });
      }

      // Click
      if (input.consumeTapInRegion(listX, cy + this.scrollY, cardW, cardH)) {
        this.game.audio.play('menuSelect');
        this.selected = i;
        this._updatePreview();
        // Clear new badge on view
        if (newSkins.includes(skin.id)) {
          const s = loadSave() as any;
          s.newSkins = (s.newSkins || []).filter((id: string) => id !== skin.id);
          writeSave(s);
        }
      }
    });

    r.endClip();


    // ── Preview panel (right side) ──
    const panelX = listX + cardW + 15;
    const panelW = W - panelX - 10;
    const panelY = listY;

    if (skins.length > 0) {
      const skin = skins[this.selected] || skins[0];
      const tier = getTierInfo(skin.tier);
      const isOwned = skin.free || allOwned || ownedSkins.includes(skin.id);
      const isEquipped = equippedSkin === skin.id;

      // Panel bg
      r.drawRoundRect(panelX, panelY, panelW, H - panelY - 10, 6, '#0d0a0d', tier.border, 0.9);

      // Tier badge
      r.drawRoundRect(panelX + 8, panelY + 8, 70, 18, 3, tier.bgColor, tier.color, 0.9);
      r.drawText(tier.name, panelX + 43, panelY + 17, {
        size: 9, color: tier.color, font: 'monospace', style: 'bold',
      });

      // Name
      r.drawText(skin.name, panelX + panelW / 2, panelY + 42, {
        size: 16, color: tier.color, style: 'bold', font: 'monospace',
        shadow: tier.color, shadowBlur: 8,
      });
      r.drawText(skin.title, panelX + panelW / 2, panelY + 60, {
        size: 10, color: '#888', font: 'monospace',
      });

      // Preview character
      this.previewSkeleton.update(dt);
      const previewX = panelX + panelW / 2;
      const previewY = panelY + 145;

      // Glow circle behind character
      r.drawRadialGradientCircle(previewX, previewY, 50 * r.scale, [tier.color + '22', 'transparent']);

      r.drawSkeleton(this.previewSkeleton, previewX, previewY, 1,
        skin.color, skin.weaponGlow, skin.bodyScale, skin.features || {});

      // Stats
      const stats = applySkinStats(skin);
      const statY = panelY + 180;
      const statLabels = [
        { label: 'HP', val: stats.maxHp, max: 200, color: '#33ff66' },
        { label: 'ATK', val: stats.attack, max: 30, color: '#ff4444' },
        { label: 'DEF', val: stats.defense, max: 20, color: '#4488ff' },
        { label: 'SPD', val: stats.speed, max: 250, color: '#ffaa00' },
        { label: 'CRIT', val: stats.critChance * 100, max: 30, color: '#ff44ff' },
      ];

      statLabels.forEach((s, i) => {
        const sy = statY + i * 20;
        r.drawText(s.label, panelX + 15, sy + 5, {
          size: 9, color: '#888', font: 'monospace', align: 'left',
        });
        r.drawBar(panelX + 45, sy, panelW - 60, 10,
          s.val / s.max, s.color, 'rgba(0,0,0,0.3)', '#333');
        r.drawText(String(Math.round(s.val)), panelX + panelW - 10, sy + 5, {
          size: 8, color: '#aaa', font: 'monospace', align: 'right',
        });
      });

      // Weapon info
      const weaponY = statY + statLabels.length * 20 + 10;
      r.drawText(`Weapon: ${skin.weaponType === 'fists' ? 'Bare Fists' : skin.weaponType.charAt(0).toUpperCase() + skin.weaponType.slice(1)}`, panelX + panelW / 2, weaponY, {
        size: 9, color: '#777', font: 'monospace',
      });

      // Specials
      r.drawText(`Specials: ${skin.specials.length > 0 ? skin.specials.join(', ') : 'None'}`, panelX + panelW / 2, weaponY + 16, {
        size: 8, color: '#666', font: 'monospace',
      });

      // Description
      r.drawText(skin.desc, panelX + panelW / 2, weaponY + 36, {
        size: 9, color: '#888', font: 'monospace',
      });

      // ── Action button ──
      const btnY = H - 60;
      const btnW2 = panelW - 30;
      const btnX = panelX + 15;

      if (isEquipped) {
        r.drawRoundRect(btnX, btnY, btnW2, 36, 5, '#0a1a0a', '#338833', 0.8);
        r.drawText('CURRENTLY ACTIVE', btnX + btnW2 / 2, btnY + 18, {
          size: 12, color: '#44aa33', font: 'monospace',
        });
      } else if (isOwned) {
        r.drawRoundRect(btnX, btnY, btnW2, 36, 5, '#0a1a10', '#44aa44', 0.9);
        r.drawText('EQUIP', btnX + btnW2 / 2, btnY + 18, {
          size: 14, color: '#44ff44', font: 'monospace', style: 'bold',
        });
        if (input.consumeTapInRegion(btnX, btnY, btnW2, 36) || input.isKeyJustPressed('Enter')) {
          this._equipSkin(skin.id);
        }
      } else if (skin.iapOnly) {
        r.drawRoundRect(btnX, btnY, btnW2, 36, 5, '#1a1500', '#ffaa00', 0.9);
        const priceLabel = skin.iapPrice || 'PREMIUM';
        r.drawText(`BUY ${priceLabel}`, btnX + btnW2 / 2, btnY + 18, {
          size: 14, color: '#ffcc00', font: 'monospace', style: 'bold',
        });
        if (input.consumeTapInRegion(btnX, btnY, btnW2, 36) || input.isKeyJustPressed('Enter')) {
          this._buyIAPSkin(skin);
        }
      } else {
        const canAfford = save.gold >= skin.cost;
        r.drawRoundRect(btnX, btnY, btnW2, 36, 5,
          canAfford ? '#1a1500' : '#0d0a05',
          canAfford ? '#ffaa33' : '#442211', 0.9);
        r.drawText(`UNLOCK — ${skin.cost} Gold`, btnX + btnW2 / 2, btnY + 18, {
          size: 13, color: canAfford ? '#ffcc44' : '#553322',
          font: 'monospace', style: 'bold',
        });
        if (input.consumeTapInRegion(btnX, btnY, btnW2, 36) && canAfford) {
          this._buySkin(skin);
        }
      }

      // Tier multiplier note
      if (tier.multiplier > 1) {
        r.drawText(`${tier.name} bonus: +${Math.round((tier.multiplier - 1) * 100)}% stats`, panelX + panelW / 2, btnY - 12, {
          size: 8, color: tier.color, font: 'monospace', alpha: 0.7,
        });
      }
    }

    // ── Keyboard navigation ──
    if (input.isKeyJustPressed('ArrowDown') || input.isKeyJustPressed('KeyS')) {
      this.selected = Math.min(skins.length - 1, this.selected + 1);
      this._updatePreview();
    }
    if (input.isKeyJustPressed('ArrowUp') || input.isKeyJustPressed('KeyW')) {
      this.selected = Math.max(0, this.selected - 1);
      this._updatePreview();
    }

    // ── Message ──
    if (this.message && this.messageTimer > 0) {
      this.messageTimer -= dt;
      const alpha = Math.min(1, this.messageTimer / 500);
      r.drawRoundRect(W / 2 - 120, H * 0.4, 240, 36, 8, '#0a0a0a', this.messageColor, alpha);
      r.drawText(this.message, W / 2, H * 0.4 + 18, {
        size: 12, color: this.messageColor, font: 'monospace', alpha,
      });
    }
  }

  _buySkin(skin: any) {
    const save = loadSave();
    if (save.gold < skin.cost) return;
    save.gold -= skin.cost;
    if (!save.ownedSkins) save.ownedSkins = [];
    if (!save.ownedSkins.includes(skin.id)) save.ownedSkins.push(skin.id);
    save.selectedSkin = skin.id;
    writeSave(save);
    missions.recordSkinCollection();
    this.game.audio.play('victory');
    this._showMessage(`Unlocked ${skin.name}!`, getTierInfo(skin.tier).color);
  }

  _equipSkin(skinId: string) {
    const save = loadSave();
    save.selectedSkin = skinId;
    writeSave(save);
    this.game.audio.play('menuSelect');
    this._showMessage('Skin equipped!', '#44aa33');
  }

  async _buyIAPSkin(skin: any) {
    if (!skin.iapProductId) return;
    const result = await iap.purchase(skin.iapProductId);
    if (result.success) {
      const save = loadSave();
      if (!save.ownedSkins) save.ownedSkins = [];
      if (!save.ownedSkins.includes(skin.id)) save.ownedSkins.push(skin.id);
      save.selectedSkin = skin.id;
      writeSave(save);
      missions.recordSkinCollection();
      this.game.audio.play('victory');
      this._showMessage(`Unlocked ${skin.name}!`, '#ffaa00');
    } else {
      this._showMessage((result as any).error || 'Purchase failed', '#ff3333');
    }
  }

  _showMessage(msg: string, color: string = '#44aa33') {
    this.message = msg;
    this.messageTimer = 2000;
    this.messageColor = color;
  }
}
