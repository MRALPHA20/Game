// ── Tournament Scene — 8-Fighter Single-Elimination ──────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import AI from '../fighter/AI.js';
import TouchControls from '../ui/TouchControls.js';
import { loadSave, writeSave } from '../core/Save.js';
import { getSkinById, applySkinStats } from '../data/Skins.js';
import { getSkillBonuses } from '../data/Skills.js';
import { getEquipmentStats } from '../data/Equipment.js';
import { CHAPTERS } from '../data/Enemies.js';
import Renderer from '../core/Renderer.js';

// ── Types ──────────────────────────────────────────────────────────

interface Contestant {
  name: string;
  isPlayer: boolean;
  // Combat stats (used for CPU vs CPU resolution)
  attack: number;
  defense: number;
  speed: number;
  maxHp: number;
  // Visual / fighter config
  config: any;
}

type TournamentState = 'bracket' | 'fight' | 'fight_result' | 'champion' | 'eliminated';

// Bracket structure:
// Round 0 (QF): matches [0,1] [2,3] [4,5] [6,7]  → 4 winners
// Round 1 (SF): matches between QF winners        → 2 winners
// Round 2 (F):  final                             → 1 winner

const ROUND_LABELS = ['Quarterfinal', 'Semifinal', 'Final'];
const ROUND_REWARDS = [200, 500, 1500];

// Flat pool of all enemy data from CHAPTERS for seeding CPU fighters
function _buildEnemyPool(): any[] {
  const pool: any[] = [];
  for (const ch of CHAPTERS) {
    for (const st of ch.stages) {
      pool.push(st.enemy);
    }
  }
  return pool;
}

export default class TournamentScene {
  game: any;

  // Tournament data
  contestants: Contestant[] = [];   // 8 entries, index 0 = player
  bracket: number[][] = [];          // bracket[round] = [winner indices into contestants]
  matchups: [number, number][] = []; // current round matchups as contestant indices
  round: number = 0;                 // 0=QF 1=SF 2=F
  playerMatchIndex: number = 0;      // which matchup in current round has the player

  // Per-fight state
  state: TournamentState = 'bracket';
  player!: Fighter;
  enemy!: Fighter;
  ai!: AI;
  controls: TouchControls;
  hitFreeze: number = 0;
  timer: number = 0;
  fightResult: 'victory' | 'defeat' | null = null;

  // FX
  particles: any[] = [];
  screenShake = { intensity: 0, x: 0, y: 0 };

  // Earned rewards this run
  goldEarned: number = 0;

  constructor(game: any) {
    this.game = game;
    this.controls = new TouchControls(game);
    this._buildTournament();
    this._buildRoundMatchups();
  }

  // ── Setup ────────────────────────────────────────────────────────

  _buildTournament() {
    const save = loadSave() as any;
    const skin = getSkinById(save.selectedSkin || save.selectedCharacter || 'ronin') as any;
    const skinStats = applySkinStats(skin);
    const skillBonuses = getSkillBonuses(save.skills);
    const equipStats = getEquipmentStats(save.equipped) as any;

    // Player contestant
    const playerContestant: Contestant = {
      name: skin.name || 'Ronin',
      isPlayer: true,
      attack: skinStats.attack + save.stats.strength * 1 + equipStats.attack,
      defense: skinStats.defense + save.stats.vitality * 0.5 + equipStats.defense,
      speed: skinStats.speed + save.stats.agility * 1.5 + equipStats.speed,
      maxHp: skinStats.maxHp + save.stats.vitality * 5 + equipStats.maxHp,
      config: {
        name: skin.name, isPlayer: true, facing: 1, x: -120,
        maxHp: skinStats.maxHp + save.stats.vitality * 5 + equipStats.maxHp,
        maxEnergy: 100 + save.stats.chi * 2 + equipStats.energy,
        attack: skinStats.attack + save.stats.strength * 1 + equipStats.attack,
        defense: skinStats.defense + save.stats.vitality * 0.5 + equipStats.defense,
        speed: skinStats.speed + save.stats.agility * 1.5 + equipStats.speed,
        critChance: skinStats.critChance + skillBonuses.critChance,
        energyRegen: skinStats.energyRegen + save.stats.chi * 0.3,
        weaponType: skin.weaponType, weapon: skin.weapon, weaponGlow: skin.weaponGlow,
        color: skin.color, bodyScale: skin.bodyScale, features: skin.features,
        specials: save.activeSkills?.length > 0 ? save.activeSkills : skin.specials,
        skillBonuses,
      },
    };

    // CPU contestants (7) — pull from enemy pool, sorted by difficulty
    const pool = _buildEnemyPool();
    // Shuffle and pick 7 varied enemies
    const shuffled = pool.sort(() => Math.random() - 0.5);
    const cpuEnemies = shuffled.slice(0, 7);

    const cpuContestants: Contestant[] = cpuEnemies.map((e: any, idx: number) => ({
      name: e.name,
      isPlayer: false,
      attack: e.attack,
      defense: e.defense,
      speed: e.speed,
      maxHp: e.maxHp,
      config: {
        name: e.name, isPlayer: false, facing: -1, x: 120,
        maxHp: e.maxHp,
        maxEnergy: 100,
        attack: e.attack,
        defense: e.defense,
        speed: e.speed,
        critChance: 0.05,
        energyRegen: 8,
        weaponType: e.weaponType,
        weapon: e.weapon,
        weaponGlow: e.weaponGlow,
        color: e.color,
        eyeColor: e.eyeColor,
        bodyScale: e.bodyScale || 1,
        specials: e.specials || [],
        aiDifficulty: e.aiDifficulty || 0.5,
        aiStyle: e.aiStyle || 'balanced',
      },
    }));

    // Arrange bracket: player always at slot 0
    this.contestants = [playerContestant, ...cpuContestants];
  }

  _buildRoundMatchups() {
    if (this.round === 0) {
      // QF — 4 matches from 8 contestants (indices 0..7)
      this.matchups = [
        [0, 1],
        [2, 3],
        [4, 5],
        [6, 7],
      ];
      this.playerMatchIndex = 0; // player (index 0) is in matchup 0
    } else if (this.round === 1) {
      // SF — bracket[0] holds QF winners (4 of them)
      const winners = this.bracket[0];
      this.matchups = [
        [winners[0], winners[1]],
        [winners[2], winners[3]],
      ];
      // Find which matchup has the player
      this.playerMatchIndex = this.matchups.findIndex(m => m.includes(0));
    } else {
      // Final
      const winners = this.bracket[1];
      this.matchups = [[winners[0], winners[1]]];
      this.playerMatchIndex = 0;
    }
  }

  // ── CPU vs CPU resolution ────────────────────────────────────────

  _resolveCpuMatch(aIdx: number, bIdx: number): number {
    const a = this.contestants[aIdx];
    const b = this.contestants[bIdx];
    // Weighted by combined power score
    const scoreA = a.attack * 2 + a.defense + a.speed * 0.5 + a.maxHp * 0.3;
    const scoreB = b.attack * 2 + b.defense + b.speed * 0.5 + b.maxHp * 0.3;
    const total = scoreA + scoreB;
    return Math.random() * total < scoreA ? aIdx : bIdx;
  }

  // ── Advance round ────────────────────────────────────────────────

  _resolveRound(playerWon: boolean) {
    const roundWinners: number[] = [];

    for (let mi = 0; mi < this.matchups.length; mi++) {
      const [aIdx, bIdx] = this.matchups[mi];
      let winner: number;

      if (mi === this.playerMatchIndex) {
        winner = playerWon ? 0 : bIdx; // player is always index 0
      } else {
        winner = this._resolveCpuMatch(aIdx, bIdx);
      }
      roundWinners.push(winner);
    }

    this.bracket[this.round] = roundWinners;
  }

  // ── Fight setup ──────────────────────────────────────────────────

  _startPlayerFight() {
    const [aIdx, bIdx] = this.matchups[this.playerMatchIndex];
    const enemyContestantIdx = aIdx === 0 ? bIdx : aIdx;
    const enemyContestant = this.contestants[enemyContestantIdx];

    const save = loadSave() as any;
    const skin = getSkinById(save.selectedSkin || 'ronin') as any;
    const skinStats = applySkinStats(skin);
    const skillBonuses = getSkillBonuses(save.skills);
    const equipStats = getEquipmentStats(save.equipped) as any;

    this.player = new Fighter({
      name: skin.name, isPlayer: true, facing: 1, x: -120,
      maxHp: skinStats.maxHp + save.stats.vitality * 5 + equipStats.maxHp,
      maxEnergy: 100 + save.stats.chi * 2 + equipStats.energy,
      attack: skinStats.attack + save.stats.strength * 1 + equipStats.attack,
      defense: skinStats.defense + save.stats.vitality * 0.5 + equipStats.defense,
      speed: skinStats.speed + save.stats.agility * 1.5 + equipStats.speed,
      critChance: skinStats.critChance + skillBonuses.critChance,
      energyRegen: skinStats.energyRegen + save.stats.chi * 0.3,
      weaponType: skin.weaponType, weapon: skin.weapon, weaponGlow: skin.weaponGlow,
      color: skin.color, bodyScale: skin.bodyScale, features: skin.features,
      specials: save.activeSkills?.length > 0 ? save.activeSkills : skin.specials,
      skillBonuses,
    });
    this.player.onSound((s: string) => this.game.audio.play(s));
    this.controls.setSpecials(this.player.specials);

    const ec = enemyContestant.config;
    this.enemy = new Fighter({
      name: ec.name, isPlayer: false, facing: -1, x: 120,
      maxHp: ec.maxHp, maxEnergy: 100,
      attack: ec.attack, defense: ec.defense, speed: ec.speed,
      critChance: 0.05, energyRegen: 8,
      weaponType: ec.weaponType, weapon: ec.weapon, weaponGlow: ec.weaponGlow,
      color: ec.color, eyeColor: ec.eyeColor, bodyScale: ec.bodyScale || 1,
      specials: ec.specials || [],
    });

    const aiDiff = Math.min(0.95, (ec.aiDifficulty || 0.5) + this.round * 0.15);
    this.ai = new AI(this.enemy, aiDiff, ec.aiStyle || 'balanced');
    this.timer = 0;
    this.state = 'fight';
  }

  // ── Main update ──────────────────────────────────────────────────

  cleanup() {
    this.player?.destroy();
    this.enemy?.destroy();
  }

  update(dt: number) {
    const r = this.game.renderer;
    const input = this.game.input;

    if (input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu');
      return;
    }

    this._updateFX(dt);

    if (this.hitFreeze > 0) { this.hitFreeze -= dt; dt *= 0.1; }
    this.timer += dt;

    switch (this.state) {
      case 'bracket':       this._updateBracket(input); break;
      case 'fight':         this._updateFight(dt, input); break;
      case 'fight_result':  this._updateFightResult(input); break;
      case 'champion':      this._updateChampion(input); break;
      case 'eliminated':    this._updateEliminated(input); break;
    }

    this._draw(r);
  }

  _updateBracket(input: any) {
    const W = this.game.renderer.W, H = this.game.renderer.H;
    // "FIGHT" button tap → start player's match
    const btnX = W / 2 - 80, btnY = H - 60, btnW = 160, btnH = 40;
    if (input.consumeTapInRegion(btnX, btnY, btnW, btnH) || input.isKeyJustPressed('Enter')) {
      this._startPlayerFight();
    }
  }

  _updateFight(dt: number, input: any) {
    this._handleInput(dt, input);
    this.player.update(dt);
    this.enemy.update(dt);
    this.ai.update(dt, this.player);
    this._checkHits();

    if (this.enemy.hp <= 0) {
      this.fightResult = 'victory';
      this.game.audio.play('victory');

      // Award round gold
      const gold = ROUND_REWARDS[this.round];
      this.goldEarned += gold;
      const save = loadSave() as any;
      save.gold = (save.gold || 0) + gold;
      writeSave(save);

      this._resolveRound(true);

      if (this.round >= 2) {
        // Won the final!
        const finalSave = loadSave() as any;
        if (!finalSave.tournamentStats) finalSave.tournamentStats = { bestTier: 'none', totalWins: 0 };
        finalSave.tournamentStats.bestTier = 'world';
        finalSave.tournamentStats.totalWins = (finalSave.tournamentStats.totalWins || 0) + 1;
        writeSave(finalSave);
        this.timer = 0;
        this.state = 'champion';
      } else {
        this.timer = 0;
        this.state = 'fight_result';
      }
    } else if (this.player.hp <= 0) {
      this.fightResult = 'defeat';
      this.game.audio.play('menuSelect');
      this._resolveRound(false);
      this.timer = 0;
      this.state = 'fight_result';
    }
  }

  _updateFightResult(input: any) {
    if (this.timer < 1000) return;
    const W = this.game.renderer.W, H = this.game.renderer.H;
    const btnX = W / 2 - 80, btnY = H * 0.7, btnW = 160, btnH = 40;
    if (input.consumeTapInRegion(btnX, btnY, btnW, btnH) ||
        input.isKeyJustPressed('Enter') || input.isKeyJustPressed('Space')) {
      if (this.fightResult === 'defeat') {
        this.state = 'eliminated';
      } else {
        // Advance to next round
        this.round++;
        this._buildRoundMatchups();
        this.timer = 0;
        this.state = 'bracket';
      }
    }
  }

  _updateChampion(input: any) {
    if (this.timer < 1500) return;
    const W = this.game.renderer.W, H = this.game.renderer.H;
    const btnX = W / 2 - 80, btnY = H * 0.8, btnW = 160, btnH = 40;
    if (input.consumeTapInRegion(btnX, btnY, btnW, btnH) ||
        input.isKeyJustPressed('Enter') || input.isKeyJustPressed('Space')) {
      this.game.changeScene('menu');
    }
  }

  _updateEliminated(input: any) {
    if (this.timer < 1000) return;
    const W = this.game.renderer.W, H = this.game.renderer.H;
    const btnX = W / 2 - 80, btnY = H * 0.75, btnW = 160, btnH = 40;
    if (input.consumeTapInRegion(btnX, btnY, btnW, btnH) ||
        input.isKeyJustPressed('Enter') || input.isKeyJustPressed('Space')) {
      this.game.changeScene('menu');
    }
  }

  // ── Input & Hit detection (mirrors RoguelikeScene pattern) ────────

  _handleInput(dt: number, input: any) {
    if (this.player.state === STATES.DEAD) return;
    if (input.consumeAction('jump') || input.consumeBuffer('ArrowUp')) this.player.jump();
    if (input.consumeAction('light')) this.player.attackLight();
    if (input.consumeAction('heavy')) this.player.attackHeavy();

    let move = 0;
    if (input.isActionDown('moveLeft')) move = -1;
    if (input.isActionDown('moveRight')) move = 1;
    if (move !== 0) {
      if (move === this.player.facing) this.player.moveForward(dt);
      else this.player.moveBackward(dt);
    } else {
      this.player.stopMoving();
    }
  }

  _checkHits() {
    [this.player, this.enemy].forEach(f => {
      if (f.activeHit && !(f as any).hitThisSwing) {
        const target = f === this.player ? this.enemy : this.player;
        const hb = f.activeHit.hitbox;
        const hitX = f.x + hb.x * f.facing;
        if (Math.abs(hitX - target.x) < hb.w) {
          target.takeDamage(f.activeHit.damage, f.activeHit.kb, f.activeHit.hitstun, f.activeHit.isCrit, f);
          (f as any).hitThisSwing = true;

          this.screenShake.intensity = Math.min(8, f.activeHit.kb * 0.5);
          this.screenShake.x = f.facing;
          this.screenShake.y = target.airborne ? -0.35 : -0.15;
          this._spawnParticles(
            this.game.renderer.W / 2 + target.x * this.game.renderer.scale,
            this.game.renderer.groundY - 60,
            '#fff', 5
          );
        }
      }
    });
  }

  // ── FX ───────────────────────────────────────────────────────────

  _updateFX(dt: number) {
    this.particles = this.particles.filter(p => {
      p.x += p.vx * (dt / 1000);
      p.y += p.vy * (dt / 1000);
      p.life -= dt;
      return p.life > 0;
    });
    this.screenShake.intensity *= 0.85;
    this.screenShake.x *= 0.8;
    this.screenShake.y *= 0.8;
  }

  _spawnParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 200,
        vy: (Math.random() - 0.5) * 200,
        life: 500, color, size: 2,
      });
    }
  }

  // ── Drawing ──────────────────────────────────────────────────────

  _draw(r: Renderer) {
    switch (this.state) {
      case 'bracket':      this._drawBracket(r); break;
      case 'fight':        this._drawFight(r); break;
      case 'fight_result': this._drawFightResult(r); break;
      case 'champion':     this._drawChampion(r); break;
      case 'eliminated':   this._drawEliminated(r); break;
    }
  }

  _drawBracket(r: Renderer) {
    const W = r.W, H = r.H;
    r.drawRect(0, 0, W, H, '#06060e');
    r.drawGradientRect(0, 0, W, H, ['rgba(20,10,40,0.8)', 'rgba(2,2,10,0.95)'], 'linear');

    r.drawText('TOURNAMENT', W / 2, 26, {
      size: 22, color: '#ffcc00', style: 'bold', font: 'monospace',
      shadow: '#ff8800', shadowBlur: 12,
    });
    r.drawText(ROUND_LABELS[this.round], W / 2, 46, {
      size: 12, color: '#aaa', font: 'monospace',
    });

    // Draw bracket tree
    // 8 names in QF positions on left, semifinal in middle, final on right
    const allNames = this.contestants.map(c => c.name);

    // Determine which indices are still active (winners so far)
    let activeSet = new Set<number>([0, 1, 2, 3, 4, 5, 6, 7]);
    for (let rd = 0; rd < this.round; rd++) {
      const winners = new Set<number>(this.bracket[rd] || []);
      activeSet = winners;
    }

    // Layout: bracket columns
    const colX = [W * 0.10, W * 0.40, W * 0.65, W * 0.85];
    const qfSlots = [0, 1, 2, 3, 4, 5, 6, 7];
    const slotH = (H * 0.75) / 8;
    const baseY = H * 0.1;

    // Draw QF names
    for (let si = 0; si < 8; si++) {
      const ci = si; // contestant index
      const sy = baseY + si * slotH + slotH / 2;
      const isPlayer = ci === 0;
      const eliminated = this.round > 0 && !activeSet.has(ci);
      const color = eliminated ? '#444' : isPlayer ? '#00ccff' : '#ccc';
      const prefix = eliminated ? 'x ' : '';

      // Checkmark for winners of previous rounds
      let suffix = '';
      for (let rd = 0; rd < this.round; rd++) {
        if ((this.bracket[rd] || []).includes(ci)) suffix = ' [?]';
      }

      r.drawText(`${prefix}${allNames[ci]}`, colX[0], sy, {
        size: 9, color, font: 'monospace', align: 'left',
      });
    }

    // Draw SF winners column (if round >= 1)
    if (this.round >= 1 && this.bracket[0]) {
      const sfWinners = this.bracket[0];
      for (let wi = 0; wi < sfWinners.length; wi++) {
        const ci = sfWinners[wi];
        const sy = baseY + wi * (slotH * 2) + slotH;
        const isPlayer = ci === 0;
        const color = isPlayer ? '#00ccff' : '#ffcc00';
        r.drawText(`+ ${allNames[ci]}`, colX[1], sy, {
          size: 9, color, font: 'monospace', align: 'left',
        });
      }
    }

    // Draw F winners column (if round >= 2)
    if (this.round >= 2 && this.bracket[1]) {
      const fWinners = this.bracket[1];
      for (let wi = 0; wi < fWinners.length; wi++) {
        const ci = fWinners[wi];
        const sy = baseY + wi * (slotH * 4) + slotH * 2;
        const isPlayer = ci === 0;
        const color = isPlayer ? '#00ccff' : '#ffcc00';
        r.drawText(`+ ${allNames[ci]}`, colX[2], sy, {
          size: 9, color, font: 'monospace', align: 'left',
        });
      }
    }

    // Highlight current player match
    const [aIdx, bIdx] = this.matchups[this.playerMatchIndex];
    const opponentIdx = aIdx === 0 ? bIdx : aIdx;
    r.drawRoundRect(W / 2 - 140, H * 0.54, 280, 50, 8, 'rgba(255,204,0,0.12)', '#ffcc00', 0.9);
    r.drawText('YOUR MATCH', W / 2, H * 0.57, {
      size: 10, color: '#ffcc00', style: 'bold', font: 'monospace',
    });
    r.drawText(
      `${this.contestants[0].name}  vs  ${this.contestants[opponentIdx].name}`,
      W / 2, H * 0.59 + 8,
      { size: 12, color: '#fff', font: 'monospace' }
    );

    // Round reward info
    r.drawText(`Win bonus: +${ROUND_REWARDS[this.round]}g`, W / 2, H * 0.67, {
      size: 10, color: '#88cc44', font: 'monospace',
    });

    // FIGHT button
    const btnX = W / 2 - 80, btnY = H - 60, btnW = 160, btnH = 40;
    r.drawRoundRect(btnX, btnY, btnW, btnH, 8, '#1a1400', '#ffcc00', 1);
    r.drawText('FIGHT!', W / 2, btnY + 20, {
      size: 16, color: '#ffcc00', style: 'bold', font: 'monospace',
    });

    // Back hint
    r.drawText('[ESC] Menu', W / 2, H - 10, {
      size: 9, color: '#444', font: 'monospace',
    });
  }

  _drawFight(r: Renderer) {
    const W = r.W, H = r.H;

    r.drawFightBackground('dojo', this.timer);
    r.drawSkeleton(this.player.skeleton, W / 2 + this.player.x * r.scale, r.groundY + this.player.airY * r.scale, this.player.facing, (this.player as any).color);
    r.drawSkeleton(this.enemy.skeleton, W / 2 + this.enemy.x * r.scale, r.groundY + this.enemy.airY * r.scale, this.enemy.facing, (this.enemy as any).color);
    r.drawParticles(this.particles);

    if (this.screenShake.intensity > 0.1) {
      r.drawScreenShake(this.screenShake.intensity, this.screenShake.x, this.screenShake.y);
    }

    // HUD
    const [aIdx, bIdx] = this.matchups[this.playerMatchIndex];
    const opponentIdx = aIdx === 0 ? bIdx : aIdx;

    r.drawText(ROUND_LABELS[this.round], W / 2, 18, { size: 13, color: '#ffcc00', style: 'bold', font: 'monospace' });

    // Player HP bar
    r.drawBar(20, 28, 200, 10, this.player.hp / this.player.maxHp, '#44ff44');
    r.drawText(this.contestants[0].name, 20, 24, { size: 9, color: '#00ccff', font: 'monospace', align: 'left' });

    // Enemy HP bar (right side)
    r.drawBar(W - 220, 28, 200, 10, this.enemy.hp / this.enemy.maxHp, '#ff4444');
    r.drawText(this.contestants[opponentIdx].name, W - 20, 24, { size: 9, color: '#ff6666', font: 'monospace', align: 'right' });
  }

  _drawFightResult(r: Renderer) {
    const W = r.W, H = r.H;

    // Keep the fight scene visible underneath
    this._drawFight(r);

    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.72)');

    if (this.fightResult === 'victory') {
      r.drawText('VICTORY!', W / 2, H * 0.32, {
        size: 36, color: '#ffcc00', style: 'bold', font: 'monospace',
        shadow: '#ff8800', shadowBlur: 20,
      });
      r.drawText(`+${ROUND_REWARDS[this.round]} Gold`, W / 2, H * 0.46, {
        size: 18, color: '#88cc44', style: 'bold', font: 'monospace',
      });
      if (this.round < 2) {
        r.drawText(`Next: ${ROUND_LABELS[this.round + 1]}`, W / 2, H * 0.55, {
          size: 13, color: '#aaa', font: 'monospace',
        });
      }
    } else {
      r.drawText('DEFEAT', W / 2, H * 0.32, {
        size: 36, color: '#ff3333', style: 'bold', font: 'monospace',
        shadow: '#aa0000', shadowBlur: 20,
      });
      r.drawText('You have been eliminated.', W / 2, H * 0.46, {
        size: 14, color: '#aa8888', font: 'monospace',
      });
      if (this.goldEarned > 0) {
        r.drawText(`Gold earned: ${this.goldEarned}g`, W / 2, H * 0.54, {
          size: 12, color: '#cc9944', font: 'monospace',
        });
      }
    }

    if (this.timer > 1000) {
      const btnX = W / 2 - 80, btnY = H * 0.7, btnW = 160, btnH = 40;
      r.drawRoundRect(btnX, btnY, btnW, btnH, 8, '#1a1400', '#ffcc00', 1);
      r.drawText('CONTINUE', W / 2, btnY + 20, {
        size: 14, color: '#ffcc00', style: 'bold', font: 'monospace',
      });
    }
  }

  _drawChampion(r: Renderer) {
    const W = r.W, H = r.H;
    r.drawRect(0, 0, W, H, '#06060e');
    r.drawGradientRect(0, 0, W, H, ['rgba(60,40,0,0.9)', 'rgba(4,4,20,0.95)'], 'linear');

    r.drawText('TOURNAMENT CHAMPION!', W / 2, H * 0.22, {
      size: 28, color: '#ffcc00', style: 'bold', font: 'monospace',
      shadow: '#ff8800', shadowBlur: 25,
    });

    r.drawText(this.contestants[0].name, W / 2, H * 0.36, {
      size: 18, color: '#fff', style: 'bold', font: 'monospace',
    });

    r.drawText(`Total Gold Earned: +${this.goldEarned}g`, W / 2, H * 0.48, {
      size: 14, color: '#88cc44', font: 'monospace',
    });
    r.drawText('World Champion title unlocked!', W / 2, H * 0.56, {
      size: 12, color: '#aa66ff', font: 'monospace',
    });

    if (this.timer > 1500) {
      const btnX = W / 2 - 80, btnY = H * 0.8, btnW = 160, btnH = 40;
      r.drawRoundRect(btnX, btnY, btnW, btnH, 8, '#1a1400', '#ffcc00', 1);
      r.drawText('RETURN', W / 2, btnY + 20, {
        size: 14, color: '#ffcc00', style: 'bold', font: 'monospace',
      });
    }
  }

  _drawEliminated(r: Renderer) {
    const W = r.W, H = r.H;
    r.drawRect(0, 0, W, H, '#06060e');
    r.drawGradientRect(0, 0, W, H, ['rgba(40,0,0,0.9)', 'rgba(4,4,20,0.95)'], 'linear');

    r.drawText('ELIMINATED', W / 2, H * 0.28, {
      size: 32, color: '#ff3333', style: 'bold', font: 'monospace',
      shadow: '#aa0000', shadowBlur: 20,
    });

    r.drawText(`Round reached: ${ROUND_LABELS[this.round]}`, W / 2, H * 0.42, {
      size: 14, color: '#cc8844', font: 'monospace',
    });

    if (this.goldEarned > 0) {
      r.drawText(`Gold earned: +${this.goldEarned}g`, W / 2, H * 0.52, {
        size: 13, color: '#88cc44', font: 'monospace',
      });
    } else {
      r.drawText('Better luck next time!', W / 2, H * 0.52, {
        size: 13, color: '#666', font: 'monospace',
      });
    }

    if (this.timer > 1000) {
      const btnX = W / 2 - 80, btnY = H * 0.75, btnW = 160, btnH = 40;
      r.drawRoundRect(btnX, btnY, btnW, btnH, 8, '#1a0808', '#ff4444', 1);
      r.drawText('RETURN', W / 2, btnY + 20, {
        size: 14, color: '#ff4444', style: 'bold', font: 'monospace',
      });
    }
  }
}
