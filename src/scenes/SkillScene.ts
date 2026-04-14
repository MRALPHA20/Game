// ── Skill Tree Scene ────────────────────────────────────────────

import { loadSave, unlockSkill, equipSkill, evolveSkill } from '../core/Save.js';
import { SKILL_TREE, getAvailableSkills } from '../data/Skills.js';

export default class SkillScene {
  game: any;
  time: number;
  selected: string | null;
  scrollX: number;
  targetScrollX: number;
  _gridPos?: Record<string, number>;

  constructor(game: any) {
    this.game = game;
    this.time = 0;
    this.selected = null;
    this.scrollX = 0;
    this.targetScrollX = 0;
  }

  update(dt: number) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;
    const save = loadSave();

    // Smooth scroll
    this.scrollX += (this.targetScrollX - this.scrollX) * 0.1;

    r.drawRect(0, 0, W, H, '#0a050d');

    // Title
    r.drawText('SKILL TREE', W / 2, 25, {
      size: 20, color: '#aa55cc', style: 'bold', font: 'monospace',
      shadow: '#8833aa', shadowBlur: 8,
    });
    r.drawText(`Skill Points: ${save.skillPoints}  |  Level: ${save.level}`, W / 2, 48, {
      size: 12, color: '#9977aa', font: 'monospace',
    });

    // Back
    r.drawRoundRect(10, 10, 80, 32, 4, '#150a1a', '#664488', 0.7);
    r.drawText('< BACK', 50, 26, { size: 11, color: '#aa88cc', font: 'monospace' });
    if (input.consumeTapInRegion(10, 10, 80, 32) || input.isKeyJustPressed('Escape')) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('menu'); return;
    }

    // Branches
    const branches = [
      { key: 'combat', name: 'Combat', color: '#cc4444' },
      { key: 'hero', name: 'Hero', color: '#4488ff' },
      { key: 'elemental', name: 'Elemental', color: '#ffcc33' },
      { key: 'legendary', name: 'Legendary', color: '#ff44ff' },
      { key: 'offense', name: 'Offense', color: '#cc8833' },
      { key: 'defense', name: 'Defense', color: '#3388cc' },
      { key: 'energy', name: 'Energy', color: '#33cc88' },
    ];

    const skills = Object.values(SKILL_TREE);
    const available = getAvailableSkills(save.skills, save.level);
    const nodeSize = 36;
    const startY = 95;
    const colW = 160;
    const rowH = nodeSize + 35;

    // Pre-compute grid position: column = branch index, row = sorted by levelReq.
    // This replaces the old O(n²) "sameAbove" scan which also created overlaps
    // when skills in the same branch had the same level requirement.
    if (!this._gridPos) {
      this._gridPos = {};
      const byBranch: Record<string, any[]> = {};
      for (const sk of skills) {
        if (!byBranch[sk.branch]) byBranch[sk.branch] = [];
        byBranch[sk.branch].push(sk);
      }
      for (const key of Object.keys(byBranch)) {
        byBranch[key].sort((a, b) => (a.levelReq || 0) - (b.levelReq || 0));
        byBranch[key].forEach((sk, idx) => { (this._gridPos as any)[sk.id] = idx; });
      }
    }

    // Handle horizontal drag
    if (input.isDragging()) {
      this.targetScrollX += (input.dragDeltaX as number);
    }
    
    // Mouse wheel scroll (if available)
    if (input.wheelDeltaY !== 0) {
      this.targetScrollX -= (input.wheelDeltaY as number);
    }
    
    const maxScroll = Math.max(0, (branches.length * colW) - W + 100);
    this.targetScrollX = Math.max(-maxScroll, Math.min(0, this.targetScrollX));

    r.save();
    r.translate(this.scrollX, 0);

    // Draw branch headers
    branches.forEach((b, i) => {
      const bx = 100 + i * colW;
      r.drawText(b.name.toUpperCase(), bx, startY - 20, {
        size: 12, color: b.color, style: 'bold', font: 'monospace',
      });
    });

    // Draw skill nodes
    skills.forEach((skill: any, i: number) => {
      const bIdx = branches.findIndex(b => b.key === skill.branch);
      if (bIdx === -1) return;
      const bx = 100 + bIdx * colW;

      const row = this._gridPos![skill.id] ?? 0;
      const ny = startY + row * rowH;
      const nx = bx;

      const unlocked = save.skills.includes(skill.id);
      const canUnlock = available.includes(skill) && save.skillPoints > 0;
      const isEquipped = save.activeSkills.includes(skill.id);
      const branchColor = branches[bIdx].color;

      // Prereq lines
      (skill.prereqs || []).forEach((prereqId: string) => {
        const prereq = (SKILL_TREE as any)[prereqId];
        if (!prereq) return;
        const pbIdx = branches.findIndex(b => b.key === prereq.branch);
        const pRow = this._gridPos![prereq.id] ?? 0;
        const py = startY + pRow * rowH;
        const px = 100 + pbIdx * colW;

        const lineColor = unlocked ? branchColor : 'rgba(100,100,100,0.3)';
        r.beginPath();
        r.moveTo(px, py + nodeSize / 2);
        r.lineTo(nx, ny - nodeSize / 2 + 5);
        r.stroke(lineColor, 2);
      });

      // Node
      const bgColor = unlocked ? '#1a1520' : canUnlock ? '#15100a' : '#0a080d';
      const bdColor = unlocked ? branchColor : canUnlock ? '#886644' : '#333';
      r.drawRoundRect(nx - nodeSize, ny - nodeSize / 2 + 5, nodeSize * 2, nodeSize, 6, bgColor, bdColor, unlocked ? 1 : 0.6);

      r.drawText(skill.name, nx, ny + 2, {
        size: 9, color: unlocked ? branchColor : canUnlock ? '#ccaa77' : '#555',
        style: 'bold', font: 'monospace',
      });

      if (!unlocked) {
        r.drawText(`${skill.cost} SP | Lv${skill.levelReq}`, nx, ny + 18, {
          size: 8, color: canUnlock ? '#998866' : '#444', font: 'monospace',
        });
      }

      if (isEquipped) {
        r.drawText('★', nx + nodeSize - 4, ny - nodeSize / 2 + 10, { size: 12, color: '#ffcc00' });
      }

      // Evolution Level
      const evoLevel = save.skillEvolutions[skill.id] || 0;
      if (evoLevel > 0) {
          for (let e = 0; e < evoLevel; e++) {
              r.drawRect(nx - nodeSize + 5 + e * 6, ny + nodeSize / 2 - 10, 4, 4, '#00ffff');
          }
      }

      if (input.consumeTapInRegion(nx - nodeSize + this.scrollX, ny - nodeSize / 2 + 5, nodeSize * 2, nodeSize)) {
        if (canUnlock) {
          unlockSkill(skill.id);
          this.game.audio.play('victory');
        } else if (unlocked && skill.type === 'special') {
          equipSkill(skill.id);
          this.game.audio.play('menuSelect');
        } else {
          this.game.audio.play('menuSelect');
        }
        this.selected = skill.id;
      }
    });

    r.restore();


    // Selection details — now shows ALL evolution tiers instead of just "next"
    if (this.selected) {
      const sk = (SKILL_TREE as any)[this.selected];
      if (sk) {
        const evoLevel = save.skillEvolutions[this.selected] || 0;
        const evos: any[] = sk.evolutions || [];
        const totalTiers = evos.length + 1; // base + N evolutions
        const panelH = 20 + totalTiers * 18 + 14;
        const panelY = H - panelH - 8;

        r.drawRoundRect(10, panelY, W - 20, panelH, 6, '#0d0a10', '#554466', 0.9);
        r.drawText(sk.name, W / 2, panelY + 12, {
          size: 12, color: '#ccaadd', style: 'bold', font: 'monospace',
        });

        // Tier rows: base + each evolution, with live highlight for current rank
        const tiers = [
          { label: 'Base', desc: sk.desc, cost: null, active: evoLevel === 0, nextUp: false },
          ...evos.map((ev, i) => ({
            label: ev.name || `Evolution ${i + 1}`,
            desc: ev.desc,
            cost: ev.cost,
            active: evoLevel === i + 1,
            nextUp: evoLevel === i,
            ev,
          })),
        ];

        tiers.forEach((t, i) => {
          const rowY = panelY + 28 + i * 18;
          const color = t.active ? '#00ffaa' : t.nextUp ? '#ffcc66' : '#887799';
          const prefix = t.active ? '● ' : t.nextUp ? '▶ ' : '  ';
          r.drawText(`${prefix}${t.label}${t.cost ? ` — ${t.cost}💎` : ''}`,
            20, rowY, { size: 9, color, font: 'monospace', style: 'bold', align: 'left' });
          r.drawText(t.desc || '', W - 20, rowY, {
            size: 9, color: '#887799', font: 'monospace', align: 'right',
          });
        });

        // Evolve button for the next tier (if any)
        const nextEvo = evos[evoLevel];
        if (nextEvo) {
          const btnW = 90, btnH = 24;
          const bx = W - 15 - btnW, by = panelY + panelH - btnH - 6;
          const canEvolve = save.gems >= nextEvo.cost;
          r.drawRoundRect(bx, by, btnW, btnH, 4,
            canEvolve ? '#1a332a' : '#222',
            canEvolve ? '#00ffaa' : '#444', 0.9);
          r.drawText(`EVOLVE ${nextEvo.cost}💎`, bx + btnW / 2, by + btnH / 2,
            { size: 8, color: canEvolve ? '#fff' : '#666', style: 'bold' });
          if (input.consumeTapInRegion(bx, by, btnW, btnH) && canEvolve) {
            evolveSkill(sk.id, nextEvo.cost);
            this.game.audio.play('victory');
          }
        }

        if (sk.type === 'special' && save.skills.includes(sk.id)) {
          r.drawText('Tap the node to equip (max 3 active)', 15, panelY + panelH - 10,
            { size: 7, color: '#776688', font: 'monospace', align: 'left' });
        }
      }
    }
  }
}
