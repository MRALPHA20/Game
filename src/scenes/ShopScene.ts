// ── Equipment Shop Scene ────────────────────────────────────────

import { loadSave, buyItem, equipItem } from '../core/Save.js';
import { WEAPONS, ARMOR, HELMS, ACCESSORIES, PETS } from '../data/Equipment.js';

export default class ShopScene {
  game: any;
  tab: string;
  scroll: number;
  targetScroll: number;
  time: number;

  constructor(game: any) {
    this.game = game;
    this.tab = 'weapons';
    this.scroll = 0;
    this.targetScroll = 0;
    this.time = 0;
  }

  update(dt: number) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;
    const save = loadSave();

    // Smooth scroll
    this.scroll += (this.targetScroll - this.scroll) * 0.1;

    r.clear();
    r.drawRect(0, 0, W, H, '#0d0805');

    // Title & gold
    r.drawRect(0, 0, W, 60, 'rgba(0,0,0,0.8)');
    r.drawText('EQUIPMENT SHOP', W / 2, 22, {
      size: 20, color: '#cc8833', style: 'bold', font: 'monospace',
      shadow: '#ff6600', shadowBlur: 8,
    });
    r.drawText(`Gold: ${save.gold}`, W / 2, 44, {
      size: 13, color: '#ffcc44', font: 'monospace',
    });

    // Back button
    r.drawRoundRect(10, 10, 80, 32, 4, '#1a1008', '#664400', 0.7);
    r.drawText('< BACK', 50, 26, { size: 11, color: '#cc8844', font: 'monospace' });
    if (input.consumeTapInRegion(10, 10, 80, 32) || input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu'); return;
    }

    // Scroll handling
    if (input.isDragging()) {
      this.targetScroll += (input.dragDeltaY as number);
    }
    if (input.wheelDeltaY) {
      this.targetScroll -= (input.wheelDeltaY as number) * 0.5;
    }

    // Tabs
    const tabs = [
      { key: 'weapons', label: 'Weapons' },
      { key: 'armor', label: 'Armor' },
      { key: 'helms', label: 'Helms' },
      { key: 'access', label: 'Accessories' },
      { key: 'pets', label: 'Pets' },
    ];

    const tabW = Math.min(75, (W - 40) / 5);
    const tabY = 65;

    tabs.forEach((tab, i) => {
      const tx = 15 + i * (tabW + 5);
      const active = this.tab === tab.key;
      r.drawRoundRect(tx, tabY, tabW, 28, 3,
        active ? '#2a1a08' : '#120d05',
        active ? '#cc8833' : '#443322',
        active ? 1 : 0.6);
      r.drawText(tab.label, tx + tabW / 2, tabY + 14, {
        size: 9, color: active ? '#ffcc44' : '#886644', font: 'monospace',
      });
      if (input.consumeTapInRegion(tx, tabY, tabW, 28)) {
        this.tab = tab.key;
        this.targetScroll = 0;
        this.scroll = 0;
      }
    });

    // Items list
    const items = this._getTabItems();
    const itemH = 75;
    const startY = tabY + 40;
    let currentY = startY + this.scroll;

    items.forEach((item: any, i: number) => {
      const iy = currentY;
      currentY += itemH + 8;

      if (iy < startY - itemH || iy > H) return;

      const owned = save.inventory.includes(item.id);
      const equipped = Object.values(save.equipped).includes(item.id);
      const canAfford = save.gold >= item.cost;
      const meetsLevel = save.level >= item.level;

      // Tier coloring
      let tierCol = '#886633'; // Common
      if (item.level >= 15) tierCol = '#ff44ff'; // Legendary
      else if (item.level >= 10) tierCol = '#ffaa00'; // Epic
      else if (item.level >= 5) tierCol = '#4488ff'; // Rare

      // Card
      const cardColor = equipped ? '#1a2010' : owned ? '#151008' : '#100a05';
      const borderColor = equipped ? '#44aa33' : owned ? tierCol : canAfford && meetsLevel ? '#664400' : '#332211';
      r.drawRoundRect(15, iy, W - 30, itemH, 6, cardColor, borderColor, 0.9);

      // Icon placeholder
      r.drawRect(25, iy + 12, 45, 50, '#000');
      r.drawRect(27, iy + 14, 41, 46, item.glow || '#222');

      // Name
      r.drawText(item.name, 80, iy + 18, {
        size: 13, color: equipped ? '#66cc44' : (owned ? tierCol : '#ddbb77'), style: 'bold',
        font: 'monospace', align: 'left',
      });

      // Stats
      const statsStr = this._getItemStatsString(item);
      r.drawText(statsStr, 80, iy + 36, {
        size: 9, color: '#998866', font: 'monospace', align: 'left',
      });

      // Desc
      r.drawText(item.desc, 80, iy + 54, {
        size: 8, color: '#665544', font: 'monospace', align: 'left',
      });

      // Action button
      const btnX = W - 90;
      const btnY = iy + 20;
      const btnW = 65;
      const btnH = 35;

      if (equipped) {
        r.drawText('EQUIPPED', btnX + btnW / 2, btnY + 17, {
          size: 9, color: '#44aa33', font: 'monospace', style: 'bold'
        });
      } else if (owned) {
        r.drawRoundRect(btnX, btnY, btnW, btnH, 4, '#1a2a10', '#44aa33', 0.8);
        r.drawText('EQUIP', btnX + btnW / 2, btnY + btnH / 2, {
          size: 10, color: '#66cc44', font: 'monospace', style: 'bold'
        });
        if (input.consumeTapInRegion(btnX, btnY, btnW, btnH)) {
          this._equipItem(item);
          this.game.audio.play('menuSelect');
        }
      } else if (item.cost > 0) {
        const affordable = canAfford && meetsLevel;
        r.drawRoundRect(btnX, btnY, btnW, btnH, 4,
          affordable ? '#2a1a00' : '#1a0a00',
          affordable ? tierCol : '#442211', 0.8);
        r.drawText(`${item.cost}g`, btnX + btnW / 2, btnY + 12, {
          size: 10, color: affordable ? '#ffcc44' : '#553322', font: 'monospace', style: 'bold'
        });
        if (!meetsLevel) {
          r.drawText(`Lv${item.level}`, btnX + btnW / 2, btnY + 25, {
            size: 8, color: '#ff4444', font: 'monospace',
          });
        }
        if (input.consumeTapInRegion(btnX, btnY, btnW, btnH) && affordable) {
          if (buyItem(item.id, item.cost)) {
            this.game.audio.play('victory');
          }
        }
      }
    });

    // Clamp scroll
    const minScroll = Math.min(0, H - 20 - (currentY - this.scroll));
    this.targetScroll = Math.max(minScroll, Math.min(0, this.targetScroll));
  }

  _getTabItems() {
    switch (this.tab) {
      case 'weapons': return Object.values(WEAPONS).filter((i: any) => i.cost >= 0);
      case 'armor': return Object.values(ARMOR).filter((i: any) => i.cost >= 0);
      case 'helms': return Object.values(HELMS);
      case 'access': return Object.values(ACCESSORIES);
      case 'pets': return Object.values(PETS);
      default: return [];
    }
  }

  _getItemStatsString(item: any) {
    const parts: string[] = [];
    if (item.attack) parts.push(`ATK+${item.attack}`);
    if (item.defense) parts.push(`DEF+${item.defense}`);
    if (item.hp) parts.push(`HP+${item.hp}`);
    if (item.speed) parts.push(`SPD+${item.speed}`);
    if (item.critChance) parts.push(`CRIT+${(item.critChance * 100).toFixed(0)}%`);
    if (item.critBonus) parts.push(`CRIT+${(item.critBonus * 100).toFixed(0)}%`);
    if (item.energy) parts.push(`EN+${item.energy}`);
    return parts.join('  ') || 'No stats';
  }

  _equipItem(item: any) {
    let slot: string | undefined;
    if ((WEAPONS as any)[item.id]) slot = 'weapon';
    else if ((ARMOR as any)[item.id]) slot = 'armor';
    else if ((HELMS as any)[item.id]) slot = 'helm';
    else if ((ACCESSORIES as any)[item.id]) slot = 'accessory';
    else if ((PETS as any)[item.id]) slot = 'pet';
    if (slot) equipItem(slot, item.id);
  }
}
