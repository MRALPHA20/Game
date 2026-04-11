// ── Skill Tree Scene ────────────────────────────────────────────

import { loadSave, unlockSkill, equipSkill, writeSave } from '../core/Save.js';
import { SKILL_TREE, getAvailableSkills, getSkillBonuses } from '../data/Skills.js';

export default class SkillScene {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.selected = null;
  }

  update(dt) {
    this.time += dt;
    const r = this.game.renderer;
    const input = this.game.input;
    const W = r.W, H = r.H;
    const save = loadSave();

    r.clear();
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
    if (input.getTapInRegion(10, 10, 80, 32) || input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu'); return;
    }

    // Branches
    const branches = [
      { key: 'combat', name: 'Combat', color: '#cc4444', x: W * 0.5 },
      { key: 'offense', name: 'Offense', color: '#cc8833', x: W * 0.2 },
      { key: 'defense', name: 'Defense', color: '#3388cc', x: W * 0.5 },
      { key: 'energy', name: 'Energy', color: '#33cc88', x: W * 0.8 },
    ];

    const skills = Object.values(SKILL_TREE);
    const available = getAvailableSkills(save.skills, save.level);
    const nodeSize = 36;
    const startY = 85;
    let col = 0;
    const colW = Math.min(160, (W - 40) / 3);

    // Draw skill nodes
    skills.forEach((skill, i) => {
      const bIdx = branches.findIndex(b => b.key === skill.branch);
      const branchX = 30 + (bIdx % 3) * colW + colW / 2;

      // Count skills in same branch above this one
      const sameAbove = skills.filter((s, si) => si < i && s.branch === skill.branch).length;
      const ny = startY + sameAbove * (nodeSize + 30);
      const nx = branchX;

      if (ny > H - 80) return; // Skip if off-screen

      const unlocked = save.skills.includes(skill.id);
      const canUnlock = available.includes(skill) && save.skillPoints > 0;
      const isEquipped = save.activeSkills.includes(skill.id);
      const branchColor = branches[bIdx]?.color || '#888';

      // Draw prereq lines
      skill.prereqs.forEach(prereqId => {
        const prereq = skills.find(s => s.id === prereqId);
        if (!prereq) return;
        const pIdx = skills.indexOf(prereq);
        const pAbove = skills.filter((s, si) => si < pIdx && s.branch === prereq.branch).length;
        const py = startY + pAbove * (nodeSize + 30);
        const px = 30 + (branches.findIndex(b => b.key === prereq.branch) % 3) * colW + colW / 2;

        r.ctx.strokeStyle = unlocked ? branchColor : 'rgba(100,100,100,0.3)';
        r.ctx.lineWidth = 2;
        r.ctx.beginPath();
        r.ctx.moveTo(px, py + nodeSize / 2);
        r.ctx.lineTo(nx, ny - nodeSize / 2 + 5);
        r.ctx.stroke();
      });

      // Node background
      const bgColor = unlocked ? '#1a1520' : canUnlock ? '#15100a' : '#0a080d';
      const bdColor = unlocked ? branchColor : canUnlock ? '#886644' : '#333';
      r.drawRoundRect(nx - nodeSize, ny - nodeSize / 2 + 5, nodeSize * 2, nodeSize, 6, bgColor, bdColor, unlocked ? 1 : 0.6);

      // Name
      r.drawText(skill.name, nx, ny + 2, {
        size: 10, color: unlocked ? branchColor : canUnlock ? '#ccaa77' : '#555',
        style: 'bold', font: 'monospace',
      });

      // Cost
      if (!unlocked) {
        r.drawText(`${skill.cost} SP | Lv${skill.levelReq}`, nx, ny + 18, {
          size: 8, color: canUnlock ? '#998866' : '#444', font: 'monospace',
        });
      }

      // Equipped indicator
      if (isEquipped) {
        r.drawText('★', nx + nodeSize - 4, ny - nodeSize / 2 + 10, {
          size: 12, color: '#ffcc00',
        });
      }

      // Tap to unlock/equip
      const tap = input.getTapInRegion(nx - nodeSize, ny - nodeSize / 2 + 5, nodeSize * 2, nodeSize);
      if (tap) {
        if (canUnlock) {
          unlockSkill(skill.id);
          this.game.audio.play('menuSelect');
        } else if (unlocked && skill.type === 'special') {
          equipSkill(skill.id);
          this.game.audio.play('menuSelect');
        }
        this.selected = skill.id;
      }
    });

    // Selected skill description
    if (this.selected) {
      const sk = SKILL_TREE[this.selected];
      if (sk) {
        r.drawRoundRect(10, H - 65, W - 20, 55, 5, '#0d0a10', '#554466', 0.9);
        r.drawText(sk.name, W / 2, H - 50, {
          size: 13, color: '#ccaadd', style: 'bold', font: 'monospace',
        });
        r.drawText(sk.desc, W / 2, H - 32, {
          size: 10, color: '#998899', font: 'monospace',
        });
        if (sk.type === 'special' && save.skills.includes(sk.id)) {
          r.drawText('Tap again to equip as active special (max 2)', W / 2, H - 18, {
            size: 8, color: '#776688', font: 'monospace',
          });
        }
      }
    }
  }
}
