// ── Character Selection Scene (Skin-as-Character) ───────────────
// Every skin in the game is a playable character.
// 290+ skins from Skins.ts appear in a scrollable paginated grid.
// Owned skins are fully selectable; locked skins show a buy prompt.
// Sets save.selectedSkin which drives every fight scene.

import { SKINS, TIERS, getSkinById, type Skin } from '../data/Skins.js';
import { loadSave, writeSave } from '../core/Save.js';
import Skeleton from '../fighter/Skeleton.js';
import * as Moves from '../fighter/Moves.js';
import Game from '../main.js';
import Renderer from '../core/Renderer.js';

type FilterTab = 'ALL' | 'OWNED' | 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';
const FILTER_TABS: FilterTab[] = ['ALL', 'OWNED', 'COMMON', 'RARE', 'EPIC', 'LEGENDARY'];

// Free starter skins that every player owns from the start
const STARTER_SKIN_IDS = ['ronin', 'brawler', 'ninja', 'knight', 'monk', 'assassin'];

export default class CharSelectScene {
  game: Game;
  returnTo: string;
  fightData: any;

  _selectedSkinId: string;
  _filterTab: FilterTab;
  _scrollRow: number;
  _scrollFrac: number;            // fractional drag accumulator (pixels → rows)
  _needsInitialScroll: boolean;   // scroll-to-selected on first update
  _previewSkeleton: Skeleton;
  _confirmTimer: number;
  _time: number;
  _buyPromptSkinId: string | null;

  constructor(game: Game, returnTo: string, fightData: any) {
    this.game = game;
    this.returnTo = returnTo || 'campaign';
    this.fightData = fightData || null;

    const save = loadSave() as any;
    // Ensure starter skins are in ownedSkins
    this._ensureStarterSkins(save);

    this._selectedSkinId = save.selectedSkin || 'ronin';
    this._filterTab = 'OWNED';
    this._scrollRow = 0;
    this._scrollFrac = 0;
    this._needsInitialScroll = true;  // resolved on first update() once we know COLS/screen size
    this._confirmTimer = 0;
    this._time = 0;
    this._buyPromptSkinId = null;

    this._previewSkeleton = new Skeleton();
    this._previewSkeleton.play(Moves.IDLE);
    this._refreshPreview();
  }

  _ensureStarterSkins(save: any) {
    if (!save.ownedSkins) save.ownedSkins = [];
    let changed = false;
    for (const id of STARTER_SKIN_IDS) {
      if (!save.ownedSkins.includes(id)) {
        save.ownedSkins.push(id);
        changed = true;
      }
    }
    if (changed) writeSave(save);
  }

  _isOwned(skinId: string, ownedSkins: string[]): boolean {
    return ownedSkins.includes(skinId);
  }

  _filteredSkins(ownedSkins: string[]): Skin[] {
    switch (this._filterTab) {
      case 'OWNED':     return SKINS.filter(s => this._isOwned(s.id, ownedSkins));
      case 'COMMON':    return SKINS.filter(s => s.tier === 'COMMON');
      case 'RARE':      return SKINS.filter(s => s.tier === 'RARE');
      case 'EPIC':      return SKINS.filter(s => s.tier === 'EPIC');
      case 'LEGENDARY': return SKINS.filter(s => s.tier === 'LEGENDARY');
      default:          return SKINS;
    }
  }

  _refreshPreview() {
    const skin = getSkinById(this._selectedSkinId);
    this._previewSkeleton = new Skeleton();
    if (skin?.weapon) {
      this._previewSkeleton.weapon = { ...skin.weapon } as any;
    } else {
      this._previewSkeleton.weapon = null;
    }
    this._previewSkeleton.play(Moves.IDLE);
  }

  _confirmSelection() {
    const save = loadSave() as any;
    if (!this._isOwned(this._selectedSkinId, save.ownedSkins || [])) return;

    save.selectedSkin = this._selectedSkinId;
    save.selectedCharacter = this._selectedSkinId;
    writeSave(save);

    if (this.fightData) {
      this.game.startFight(this.fightData.chapter, this.fightData.si);
    } else {
      this.game.changeScene(this.returnTo || 'menu');
    }
  }

  update(dt: number) {
    this._time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;

    this._previewSkeleton.update(dt);
    if (!this._previewSkeleton.isPlaying()) {
      this._previewSkeleton.play(Moves.IDLE);
    }

    // Confirm flash then navigate
    if (this._confirmTimer > 0) {
      this._confirmTimer -= dt;
      if (this._confirmTimer <= 0) {
        this._confirmSelection();
        return;
      }
    }

    // ── Background ────────────────────────────────────────────
    r.drawRect(0, 0, W, H, '#080608');

    // ── Title ─────────────────────────────────────────────────
    r.drawText('CHOOSE YOUR FIGHTER', W / 2, 22, {
      size: 18, color: '#ddaa44', style: 'bold', font: 'monospace',
      shadow: '#ff8800', shadowBlur: 10,
    });

    // ── Back button ───────────────────────────────────────────
    const backTap = input.consumeTapInRegion(8, 6, 70, 28);
    r.drawRoundRect(8, 6, 70, 26, 4, '#1a1008', '#664400', 0.8);
    r.drawText('< BACK', 43, 19, { size: 10, color: '#cc8844', font: 'monospace' });
    if (backTap || input.isKeyJustPressed('Escape')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene(this.returnTo === 'campaign' ? 'campaign' : 'menu');
      return;
    }

    const save = loadSave() as any;
    const ownedSkins: string[] = save.ownedSkins || [];
    const filtered = this._filteredSkins(ownedSkins);

    // ── Filter tabs ───────────────────────────────────────────
    const tabY = 36;
    const tabH = 22;
    const tabCount = FILTER_TABS.length;
    const tabAreaW = W - 16;
    const tabW = Math.floor(tabAreaW / tabCount);

    for (let ti = 0; ti < tabCount; ti++) {
      const tab = FILTER_TABS[ti];
      const tx = 8 + ti * tabW;
      const isActive = this._filterTab === tab;
      const tabColor = isActive ? '#ddaa44' : '#555';
      const tabBg   = isActive ? '#2a1e00' : '#111';

      const tabTap = input.consumeTapInRegion(tx, tabY, tabW - 2, tabH);
      r.drawRoundRect(tx, tabY, tabW - 2, tabH, 3, tabBg, tabColor, isActive ? 1 : 0.5);
      r.drawText(tab, tx + (tabW - 2) / 2, tabY + tabH / 2, {
        size: 7, color: tabColor, style: isActive ? 'bold' : 'normal', font: 'monospace',
      });
      if (tabTap) {
        this._filterTab = tab;
        this._scrollRow = 0;
        this.game.audio.play('menuSelect');
      }
    }

    // ── Grid layout ───────────────────────────────────────────
    const isWide = W > 600;
    const gridAreaW = isWide ? Math.floor(W * 0.56) : W;
    const previewX = isWide ? Math.floor(W * 0.58) : 0;
    const previewW = isWide ? W - previewX - 6 : 0;

    const COLS = 4;
    const CARD_PAD = 4;
    const gridStartY = tabY + tabH + 8;
    const gridEndY = H - 50;
    const gridH = gridEndY - gridStartY;

    const cardW = Math.floor((gridAreaW - CARD_PAD * (COLS + 1)) / COLS);
    const cardH = Math.min(82, Math.floor(cardW * 0.88));
    const ROWS_VISIBLE = Math.max(1, Math.floor((gridH - 2) / (cardH + CARD_PAD)));
    const SKINS_PER_PAGE = COLS * ROWS_VISIBLE;

    const totalRows = Math.ceil(filtered.length / COLS);
    const maxScrollRow = Math.max(0, totalRows - ROWS_VISIBLE);
    this._scrollRow = Math.min(this._scrollRow, maxScrollRow);

    // On first update, scroll to show the currently selected skin
    if (this._needsInitialScroll) {
      this._needsInitialScroll = false;
      const selIdx = filtered.findIndex(s => s.id === this._selectedSkinId);
      if (selIdx >= 0) {
        const targetRow = Math.floor(selIdx / COLS);
        this._scrollRow = Math.min(maxScrollRow, Math.max(0, targetRow - Math.floor(ROWS_VISIBLE / 2)));
      }
    }

    const startIdx = this._scrollRow * COLS;
    const endIdx = Math.min(startIdx + SKINS_PER_PAGE, filtered.length);

    // Skin count + page info
    const ownedCount = ownedSkins.length;
    const countLabel = this._filterTab === 'OWNED'
      ? `${ownedCount} / ${SKINS.length} owned`
      : `${filtered.length} fighters`;
    const pageLabel = maxScrollRow > 0
      ? `  (page ${this._scrollRow + 1}/${maxScrollRow + 1})`
      : '';
    r.drawText(countLabel + pageLabel, (gridAreaW - 40) / 2, gridStartY - 4, {
      size: 7, color: '#444', font: 'monospace',
    });

    // ── Scroll arrows ─────────────────────────────────────────
    const arrowW = 34;
    const arrowX = gridAreaW - arrowW - 2;
    if (this._scrollRow > 0) {
      const upTap = input.consumeTapInRegion(arrowX, gridStartY, arrowW, 22);
      r.drawRoundRect(arrowX, gridStartY, arrowW, 22, 3, '#1a1520', '#555', 0.8);
      r.drawText('▲', arrowX + arrowW / 2, gridStartY + 11, { size: 11, color: '#aaa', font: 'monospace' });
      if (upTap) { this._scrollRow--; this.game.audio.play('menuSelect'); }
    }
    if (this._scrollRow < maxScrollRow) {
      const downTap = input.consumeTapInRegion(arrowX, gridEndY - 24, arrowW, 22);
      r.drawRoundRect(arrowX, gridEndY - 24, arrowW, 22, 3, '#1a1520', '#555', 0.8);
      r.drawText('▼', arrowX + arrowW / 2, gridEndY - 13, { size: 11, color: '#aaa', font: 'monospace' });
      if (downTap) { this._scrollRow++; this.game.audio.play('menuSelect'); }
    }

    // ── Skin grid cards ───────────────────────────────────────
    for (let idx = startIdx; idx < endIdx; idx++) {
      const skin = filtered[idx];
      const pos  = idx - startIdx;
      const col  = pos % COLS;
      const row  = Math.floor(pos / COLS);
      const cx   = CARD_PAD + col * (cardW + CARD_PAD);
      const cy   = gridStartY + row * (cardH + CARD_PAD);

      const isSelected = skin.id === this._selectedSkinId;
      const skinOwned  = this._isOwned(skin.id, ownedSkins);
      const tierData   = TIERS[skin.tier] || TIERS.COMMON;
      const borderCol  = isSelected ? tierData.color : (skinOwned ? tierData.border : '#2a2a2a');
      const bgCol      = isSelected ? tierData.bgColor : (skinOwned ? '#0f0d12' : '#080808');

      const tap = input.consumeTapInRegion(cx, cy, cardW, cardH);
      if (tap) {
        this.game.audio.play('menuSelect');
        if (isSelected && skinOwned) {
          // Tap again on already-selected owned skin = confirm immediately
          this._confirmTimer = 200;
        } else {
          this._selectedSkinId = skin.id;
          this._refreshPreview();
          this._buyPromptSkinId = skinOwned ? null : skin.id;
        }
      }

      // Glow border for selected
      if (isSelected) {
        r.drawRoundRect(cx - 2, cy - 2, cardW + 4, cardH + 4, 7, 'transparent', tierData.color, 0.85);
      }
      r.drawRoundRect(cx, cy, cardW, cardH, 5, bgCol, borderCol, skinOwned ? 1 : 0.4);

      // Tier color stripe at top
      r.drawRect(cx + 2, cy + 2, cardW - 4, 3, tierData.color + '99');

      // Skin name
      const nameColor = isSelected ? tierData.color : (skinOwned ? '#ccc' : '#444');
      const shortName = skin.name.length > 13 ? skin.name.substring(0, 12) + '.' : skin.name;
      r.drawText(shortName, cx + cardW / 2, cy + 15, {
        size: 7, color: nameColor, style: isSelected ? 'bold' : 'normal', font: 'monospace',
      });

      if (skinOwned) {
        // Weapon type
        r.drawText(skin.weaponType.substring(0, 8).toUpperCase(), cx + cardW / 2, cy + 27, {
          size: 6, color: '#556', font: 'monospace',
        });

        // ATK bar
        const barX = cx + 4;
        const barMaxW = cardW - 8;
        const labelW = 12;
        const bw = barMaxW - labelW;
        r.drawText('A', barX + labelW - 1, cy + cardH - 22, { size: 6, color: '#885544', font: 'monospace', align: 'right' });
        r.drawBar(barX + labelW, cy + cardH - 26, bw, 5,
          Math.min(skin.stats.attack / 25, 1), '#ff6644', 'rgba(255,255,255,0.05)', 'rgba(0,0,0,0.3)');

        // HP bar
        r.drawText('H', barX + labelW - 1, cy + cardH - 12, { size: 6, color: '#447755', font: 'monospace', align: 'right' });
        r.drawBar(barX + labelW, cy + cardH - 16, bw, 5,
          Math.min(skin.stats.maxHp / 220, 1), '#44cc44', 'rgba(255,255,255,0.05)', 'rgba(0,0,0,0.3)');

        // Selected dot
        if (isSelected) {
          r.drawText('●', cx + cardW - 7, cy + 8, { size: 8, color: tierData.color, font: 'monospace' });
        }
      } else {
        // Locked overlay
        r.drawRect(cx + 1, cy + 20, cardW - 2, cardH - 21, 'rgba(0,0,0,0.65)');
        r.drawText('LOCK', cx + cardW / 2, cy + cardH / 2 - 2, {
          size: 7, color: '#443333', style: 'bold', font: 'monospace',
        });
        if (skin.iapOnly) {
          r.drawText('IAP', cx + cardW / 2, cy + cardH - 9, {
            size: 6, color: '#cc8844', font: 'monospace',
          });
        } else if (skin.cost > 0) {
          r.drawText(`${skin.cost}g`, cx + cardW / 2, cy + cardH - 9, {
            size: 6, color: '#886600', font: 'monospace',
          });
        }
      }
    }

    // ── Buy prompt overlay ────────────────────────────────────
    if (this._buyPromptSkinId) {
      const bSkin = getSkinById(this._buyPromptSkinId);
      if (bSkin && !this._isOwned(this._buyPromptSkinId, ownedSkins)) {
        this._drawBuyPrompt(r, input, W, H, bSkin, save);
      } else {
        this._buyPromptSkinId = null;
      }
    }

    // ── Preview panel (wide: right side; narrow: none) ────────
    const selSkin = getSkinById(this._selectedSkinId) || SKINS[0];
    const selOwned = this._isOwned(this._selectedSkinId, ownedSkins);

    if (isWide) {
      this._drawPreviewPanel(r, selSkin, selOwned, previewX, previewW, H);
    }

    // ── SELECT button ─────────────────────────────────────────
    const btnW = 160;
    const btnH = 36;
    const btnCenterX = isWide ? previewX + previewW / 2 : W / 2;
    const btnX = btnCenterX - btnW / 2;
    const btnY = H - 44;
    const tierData = TIERS[selSkin.tier] || TIERS.COMMON;

    if (!selOwned) {
      r.drawRoundRect(btnX, btnY, btnW, btnH, 5, '#110808', '#331111', 0.9);
      r.drawText('NOT OWNED', btnCenterX, btnY + btnH / 2, {
        size: 11, color: '#553333', style: 'bold', font: 'monospace',
      });
    } else if (this._confirmTimer > 0) {
      r.drawRoundRect(btnX, btnY, btnW, btnH, 5, tierData.color + 'aa', '#fff', 1);
      r.drawText('SELECTED!', btnCenterX, btnY + btnH / 2, {
        size: 13, color: '#000', style: 'bold', font: 'monospace',
      });
    } else {
      const btnTap = input.consumeTapInRegion(btnX, btnY, btnW, btnH);
      r.drawRoundRect(btnX, btnY, btnW, btnH, 5, '#1a1520', tierData.color, 0.95);
      r.drawText('SELECT', btnCenterX, btnY + btnH / 2, {
        size: 13, color: tierData.color, style: 'bold', font: 'monospace',
      });
      if ((btnTap || input.isKeyJustPressed('Enter')) && this._confirmTimer <= 0) {
        this.game.audio.play('menuSelect');
        this._confirmTimer = 250;
      }
    }

    // ── Touch drag scroll (mobile) ────────────────────────────
    // dragDeltaY is negative when dragging up (scrolling down into content)
    const dragDY = (input as any).dragDeltaY || 0;
    if (Math.abs(dragDY) > 1) {
      const rowH = cardH + CARD_PAD;
      this._scrollFrac -= dragDY / rowH;   // drag up → scroll down
      const snap = Math.round(this._scrollFrac);
      if (snap !== 0) {
        this._scrollRow = Math.max(0, Math.min(maxScrollRow, this._scrollRow + snap));
        this._scrollFrac -= snap;
      }
    }

    // ── Keyboard scroll ───────────────────────────────────────
    if (input.isKeyJustPressed('ArrowDown') || input.isKeyJustPressed('KeyS')) {
      this._scrollRow = Math.min(maxScrollRow, this._scrollRow + 1);
    }
    if (input.isKeyJustPressed('ArrowUp') || input.isKeyJustPressed('KeyW')) {
      this._scrollRow = Math.max(0, this._scrollRow - 1);
    }
  }

  _drawBuyPrompt(r: Renderer, input: any, W: number, H: number, skin: Skin, save: any) {
    const tierData = TIERS[skin.tier] || TIERS.COMMON;
    const pW = Math.min(270, W * 0.65);
    const pH = skin.iapOnly ? 72 : 84;
    const px = W / 2 - pW / 2;
    const py = H - 148;

    r.drawRoundRect(px, py, pW, pH, 8, '#0d0a14', tierData.border, 1);

    // Close button
    const closeTap = input.consumeTapInRegion(px + pW - 26, py + 4, 22, 18);
    r.drawText('✕', px + pW - 15, py + 13, { size: 10, color: '#666', font: 'monospace' });
    if (closeTap || input.isKeyJustPressed('Escape')) { this._buyPromptSkinId = null; return; }

    if (skin.iapOnly) {
      r.drawText(`${skin.name}`, W / 2, py + 22, {
        size: 11, color: tierData.color, style: 'bold', font: 'monospace',
      });
      r.drawText('Premium skin — visit Skin Shop to purchase', W / 2, py + 44, {
        size: 8, color: '#888', font: 'monospace',
      });
      r.drawText(`${skin.iapPrice || 'IAP'}`, W / 2, py + 60, {
        size: 9, color: '#ffaa44', font: 'monospace',
      });
      return;
    }

    const canAfford = (save.gold || 0) >= skin.cost;
    r.drawText(`Unlock: ${skin.name}`, W / 2, py + 18, {
      size: 11, color: tierData.color, style: 'bold', font: 'monospace',
    });
    r.drawText(
      `${skin.cost}g  |  You have: ${save.gold || 0}g`,
      W / 2, py + 34,
      { size: 8, color: canAfford ? '#aaa' : '#ff5533', font: 'monospace' }
    );

    if (canAfford) {
      const confW = 120, confH = 28;
      const confX = W / 2 - confW / 2;
      const confY = py + 48;
      const confTap = input.consumeTapInRegion(confX, confY, confW, confH);
      r.drawRoundRect(confX, confY, confW, confH, 4, '#1a1200', '#ffcc00', 1);
      r.drawText(`UNLOCK  ${skin.cost}g`, W / 2, confY + 14, {
        size: 9, color: '#ffcc00', style: 'bold', font: 'monospace',
      });
      if (confTap) {
        save.gold -= skin.cost;
        if (!save.ownedSkins) save.ownedSkins = [];
        save.ownedSkins.push(skin.id);
        writeSave(save);
        this._buyPromptSkinId = null;
        this.game.audio.play('menuSelect');
      }
    } else {
      r.drawText(`Not enough gold`, W / 2, py + 60, {
        size: 8, color: '#663322', font: 'monospace',
      });
    }
  }

  _drawPreviewPanel(r: Renderer, skin: Skin, owned: boolean, px: number, pw: number, H: number) {
    const cx = px + pw / 2;
    const tierData = TIERS[skin.tier] || TIERS.COMMON;

    // Panel background
    r.drawRoundRect(px + 4, 58, pw - 8, H - 108, 8, 'rgba(8,6,12,0.9)', '#1a1a22', 0.7);

    // Tier badge
    r.drawText(tierData.name.toUpperCase(), cx, 74, {
      size: 9, color: tierData.color, style: 'bold', font: 'monospace',
    });

    // Skin name
    r.drawText(skin.name, cx, 90, {
      size: 15, color: tierData.color, style: 'bold', font: 'monospace',
      shadow: tierData.color, shadowBlur: 8,
    });
    r.drawText(skin.title, cx, 106, {
      size: 9, color: '#666', font: 'monospace',
    });

    // Skeleton preview
    const skeletonScale = skin.bodyScale * 2.0;
    const skeletonY = H * 0.46;
    r.drawSkeleton(this._previewSkeleton, cx, skeletonY, 1, skin.color, skin.weaponGlow, skeletonScale);

    // Stat bars
    const statsY = skeletonY + 58;
    const statsX = px + 14;
    const statsW = pw - 28;
    const labelW = 26;
    const barW = statsW - labelW - 4;
    const maxValues = [220, 25, 18, 300];
    const barColors = ['#44cc44', '#ff6644', '#4488ff', '#ffcc00'];
    const labels = ['HP', 'ATK', 'DEF', 'SPD'];
    const vals = [skin.stats.maxHp, skin.stats.attack, skin.stats.defense, skin.stats.speed];

    for (let i = 0; i < 4; i++) {
      const sy = statsY + i * 15;
      if (sy > H - 88) break;
      r.drawText(labels[i], statsX + labelW - 2, sy + 4, {
        size: 7, color: '#777', font: 'monospace', align: 'right',
      });
      r.drawBar(statsX + labelW + 2, sy, barW, 8,
        Math.min(vals[i] / maxValues[i], 1), barColors[i],
        'rgba(255,255,255,0.05)', 'rgba(0,0,0,0.3)');
      r.drawText(String(vals[i]), statsX + statsW, sy + 4, {
        size: 7, color: barColors[i], font: 'monospace', align: 'right',
      });
    }

    // Crit chance
    const critY = statsY + 4 * 15;
    if (critY < H - 88) {
      r.drawText(`CRIT: ${Math.round(skin.stats.critChance * 100)}%`, cx, critY + 4, {
        size: 7, color: '#cc8844', font: 'monospace',
      });
    }

    // Passive ability
    const passiveY = critY + 18;
    if (passiveY < H - 88 && skin.passive) {
      r.drawText(`✦ ${skin.passive.name}`, cx, passiveY, {
        size: 9, color: '#aa66ff', style: 'bold', font: 'monospace',
      });
      if (passiveY + 14 < H - 88) {
        const desc = skin.passive.desc.length > 44
          ? skin.passive.desc.substring(0, 42) + '…'
          : skin.passive.desc;
        r.drawText(desc, cx, passiveY + 14, {
          size: 7, color: '#7744aa', font: 'monospace',
        });
      }
    }

    // Weapon type line
    const weapY = passiveY + 32;
    if (weapY < H - 88) {
      r.drawText(`Weapon: ${skin.weaponType}`, cx, weapY, {
        size: 8, color: '#555', font: 'monospace',
      });
    }

    // Not-owned banner at bottom of panel
    if (!owned) {
      r.drawRoundRect(px + 8, H - 106, pw - 16, 20, 4, 'rgba(80,0,0,0.6)', '#551111', 0.9);
      const lockLabel = skin.iapOnly ? 'Premium — Skin Shop' : `Locked — ${skin.cost}g`;
      r.drawText(lockLabel, cx, H - 96, {
        size: 8, color: '#aa3333', font: 'monospace',
      });
    }
  }

  _drawWrappedText(r: Renderer, text: string, x: number, y: number, maxWidth: number, opts: any) {
    const words = text.split(' ');
    let line = '';
    let lineY = y;
    for (const word of words) {
      const testLine = line ? line + ' ' + word : word;
      const metrics = r.measureText(testLine, opts.size || 10, opts.font || 'monospace');
      if (metrics.width > maxWidth && line) {
        r.drawText(line, x, lineY, opts);
        line = word;
        lineY += (opts.size || 10) + 3;
      } else {
        line = testLine;
      }
    }
    if (line) r.drawText(line, x, lineY, opts);
  }
}
