// ── Equipment Shop Scene ────────────────────────────────────────

import { loadSave, buyItem, equipItem } from '../core/Save.js';
import { getShopItems, getItemById, WEAPONS, ARMOR, HELMS, ACCESSORIES } from '../data/Equipment.js';

export default class ShopScene {
  constructor(game) {
    this.game = game;
    this.tab = 'weapons';
    this.scroll = 0;
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;
    const save = loadSave();

    r.clear();
    r.drawRect(0, 0, W, H, '#0d0805');

    // Title & gold
    r.drawText('EQUIPMENT SHOP', W / 2, 25, {
      size: 20, color: '#cc8833', style: 'bold', font: 'monospace',
      shadow: '#ff6600', shadowBlur: 8,
    });
    r.drawText(`Gold: ${save.gold}`, W / 2, 48, {
      size: 13, color: '#ffcc44', font: 'monospace',
    });

    // Back button
    r.drawRoundRect(10, 10, 80, 32, 4, '#1a1008', '#664400', 0.7);
    r.drawText('< BACK', 50, 26, { size: 11, color: '#cc8844', font: 'monospace' });
    if (input.getTapInRegion(10, 10, 80, 32) || input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu'); return;
    }

    // Tabs
    const tabs = [
      { key: 'weapons', label: 'Weapons', data: WEAPONS },
      { key: 'armor', label: 'Armor', data: ARMOR },
      { key: 'helms', label: 'Helms', data: HELMS },
      { key: 'access', label: 'Accessories', data: ACCESSORIES },
    ];

    const tabW = Math.min(90, (W - 40) / 4);
    const tabY = 65;

    tabs.forEach((tab, i) => {
      const tx = 15 + i * (tabW + 5);
      const active = this.tab === tab.key;
      r.drawRoundRect(tx, tabY, tabW, 28, 3,
        active ? '#2a1a08' : '#120d05',
        active ? '#cc8833' : '#443322',
        active ? 1 : 0.6);
      r.drawText(tab.label, tx + tabW / 2, tabY + 14, {
        size: 10, color: active ? '#ffcc44' : '#886644', font: 'monospace',
      });
      if (input.getTapInRegion(tx, tabY, tabW, 28)) {
        this.tab = tab.key;
        this.scroll = 0;
      }
    });

    // Items list
    const items = this._getTabItems();
    const itemH = 72;
    const startY = tabY + 40;
    const listH = H - startY - 20;

    items.forEach((item, i) => {
      const iy = startY + i * (itemH + 6) - this.scroll;
      if (iy < startY - itemH || iy > H) return;

      const owned = save.inventory.includes(item.id);
      const equipped = Object.values(save.equipped).includes(item.id);
      const canAfford = save.gold >= item.cost;
      const meetsLevel = save.level >= item.level;

      // Card
      const cardColor = equipped ? '#1a2010' : owned ? '#151008' : '#100a05';
      const borderColor = equipped ? '#44aa33' : owned ? '#886633' : canAfford && meetsLevel ? '#664400' : '#332211';
      r.drawRoundRect(15, iy, W - 30, itemH, 5, cardColor, borderColor, 0.9);

      // Name
      r.drawText(item.name, 25, iy + 16, {
        size: 13, color: equipped ? '#66cc44' : '#ddbb77', style: 'bold',
        font: 'monospace', align: 'left',
      });

      // Stats
      const statsStr = this._getItemStatsString(item);
      r.drawText(statsStr, 25, iy + 34, {
        size: 10, color: '#998866', font: 'monospace', align: 'left',
      });

      // Desc
      r.drawText(item.desc, 25, iy + 50, {
        size: 9, color: '#665544', font: 'monospace', align: 'left',
      });

      // Action button
      const btnX = W - 100;
      const btnY = iy + 15;
      const btnW = 70;
      const btnH = 28;

      if (equipped) {
        r.drawText('EQUIPPED', btnX + btnW / 2, btnY + 14, {
          size: 9, color: '#44aa33', font: 'monospace',
        });
      } else if (owned) {
        r.drawRoundRect(btnX, btnY, btnW, btnH, 3, '#1a2a10', '#44aa33', 0.8);
        r.drawText('EQUIP', btnX + btnW / 2, btnY + btnH / 2, {
          size: 10, color: '#66cc44', font: 'monospace',
        });
        if (input.getTapInRegion(btnX, btnY, btnW, btnH)) {
          this._equipItem(item);
          this.game.audio.play('menuSelect');
        }
      } else if (item.cost > 0) {
        const affordable = canAfford && meetsLevel;
        r.drawRoundRect(btnX, btnY, btnW, btnH, 3,
          affordable ? '#2a1a00' : '#1a0a00',
          affordable ? '#cc8833' : '#442211', 0.8);
        r.drawText(`${item.cost}g`, btnX + btnW / 2, btnY + 10, {
          size: 10, color: affordable ? '#ffcc44' : '#553322', font: 'monospace',
        });
        if (!meetsLevel) {
          r.drawText(`Lv${item.level}`, btnX + btnW / 2, btnY + 22, {
            size: 8, color: '#553322', font: 'monospace',
          });
        }
        if (input.getTapInRegion(btnX, btnY, btnW, btnH) && affordable) {
          buyItem(item.id, item.cost);
          this.game.audio.play('menuSelect');
        }
      }
    });

    // Scroll with keys
    if (input.isKeyDown('ArrowDown')) this.scroll += 3;
    if (input.isKeyDown('ArrowUp')) this.scroll = Math.max(0, this.scroll - 3);
  }

  _getTabItems() {
    switch (this.tab) {
      case 'weapons': return Object.values(WEAPONS).filter(i => i.cost >= 0);
      case 'armor': return Object.values(ARMOR).filter(i => i.cost >= 0);
      case 'helms': return Object.values(HELMS);
      case 'access': return Object.values(ACCESSORIES);
      default: return [];
    }
  }

  _getItemStatsString(item) {
    const parts = [];
    if (item.attack) parts.push(`ATK+${item.attack}`);
    if (item.defense) parts.push(`DEF+${item.defense}`);
    if (item.hp) parts.push(`HP+${item.hp}`);
    if (item.speed) parts.push(`SPD+${item.speed}`);
    if (item.critChance) parts.push(`CRIT+${(item.critChance * 100).toFixed(0)}%`);
    if (item.critBonus) parts.push(`CRIT+${(item.critBonus * 100).toFixed(0)}%`);
    if (item.energy) parts.push(`EN+${item.energy}`);
    return parts.join('  ') || 'No stats';
  }

  _equipItem(item) {
    let slot;
    if (WEAPONS[item.id]) slot = 'weapon';
    else if (ARMOR[item.id]) slot = 'armor';
    else if (HELMS[item.id]) slot = 'helm';
    else if (ACCESSORIES[item.id]) slot = 'accessory';
    if (slot) equipItem(slot, item.id);
  }
}
