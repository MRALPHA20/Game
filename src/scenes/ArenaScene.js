// ── Arena Scene — Endless Survival Mode ─────────────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import AI from '../fighter/AI.js';
import TouchControls from '../ui/TouchControls.js';
import { loadSave } from '../core/Save.js';
import { getItemById, calculateEquipStats } from '../data/Equipment.js';
import { getSkillBonuses } from '../data/Skills.js';
import { CHAPTERS } from '../data/Enemies.js';
import { getSkinById, applySkinStats } from '../data/Skins.js';

const BACKGROUNDS = ['dojo', 'forest', 'temple', 'volcano', 'throne'];

export default class ArenaScene {
  constructor(game) {
    this.game = game;

    // Arena state
    this.wave = 0;
    this.score = 0;
    this.kills = 0;
    this.killStreak = 0;
    this.scoreMultiplier = 1.0;
    this.totalTime = 0;
    this.bestCombo = 0;

    // Current fight tracking
    this.currentCombo = 0;
    this.maxCombo = 0;
    this.totalDamageDealt = 0;
    this.comboDisplay = 0;
    this.comboDisplayTimer = 0;

    // Effects
    this.hitFreeze = 0;
    this.screenShake = { x: 0, y: 0, intensity: 0 };
    this.screenFlash = { color: '#fff', alpha: 0 };

    // Background rotation
    this.currentBackground = BACKGROUNDS[0];

    // Touch controls
    this.controls = new TouchControls(game.renderer, game.input);

    // State machine: intro, nextWave, fight, break, death, result
    this.state = 'intro';
    this.timer = 0;
    this.resultTimer = 0;

    // Player setup (persists across waves)
    this._setupPlayer();

    // Start first wave
    this._nextWave();
  }

  _setupPlayer() {
    const save = loadSave();
    const equipStats = calculateEquipStats(save.equipped);
    const skillBonuses = getSkillBonuses(save.skills);
    const weapon = getItemById(save.equipped.weapon);
    const skin = getSkinById(save.selectedSkin || save.selectedCharacter || 'ronin');
    const skinStats = applySkinStats(skin);

    const baseHp = skinStats.maxHp + save.stats.vitality * 3 + equipStats.hp;
    const baseAtk = skinStats.attack + save.stats.strength * 0.8 + equipStats.attack;
    const baseDef = skinStats.defense + save.stats.vitality * 0.2 + equipStats.defense;
    const baseSpd = skinStats.speed + save.stats.agility * 1.5 + equipStats.speed;
    const baseCrit = skinStats.critChance + save.stats.agility * 0.002 + equipStats.critChance + skillBonuses.critChance;
    const baseEnergy = 100 + save.stats.chi * 2 + equipStats.energy + skillBonuses.energy;
    const baseEnergyRegen = skinStats.energyRegen + save.stats.chi * 0.3 + (equipStats.energyRegen || 0);

    const useEquipWeapon = weapon && weapon.id !== 'fists';

    this.player = new Fighter({
      name: skin.name,
      isPlayer: true,
      facing: 1,
      x: -120,
      maxHp: Math.floor(baseHp * (1 + skillBonuses.defenseMult)),
      maxEnergy: Math.floor(baseEnergy),
      attack: Math.floor(baseAtk * (1 + skillBonuses.attackMult)),
      defense: Math.floor(baseDef * (1 + skillBonuses.defenseMult)),
      speed: Math.floor(baseSpd),
      critChance: baseCrit,
      energyRegen: baseEnergyRegen * (1 + skillBonuses.energyRegenMult),
      weaponType: useEquipWeapon ? weapon.type : skin.weaponType,
      weapon: useEquipWeapon ? weapon.weapon : skin.weapon,
      weaponGlow: useEquipWeapon ? weapon.glow : skin.weaponGlow,
      eyeColor: skin.eyeColor,
      color: skin.color,
      bodyScale: skin.bodyScale,
      features: skin.features || null,
      specials: save.activeSkills.length > 0 ? save.activeSkills : skin.specials,
    });

    this.player.onSound((s) => this.game.audio.play(s));
  }

  _nextWave() {
    this.wave++;

    // Rotate background every 5 waves
    if ((this.wave - 1) % 5 === 0) {
      const bgIndex = Math.floor((this.wave - 1) / 5) % BACKGROUNDS.length;
      this.currentBackground = BACKGROUNDS[bgIndex];
    }

    // Increase score multiplier with consecutive wins
    this.scoreMultiplier = 1.0 + (this.wave - 1) * 0.1;

    // Pick enemy based on wave
    const isBossWave = this.wave % 5 === 0;
    const enemyData = isBossWave ? this._pickBoss() : this._pickEnemy();

    // Scale enemy stats with wave number
    const scaleFactor = 1 + (this.wave - 1) * 0.08;

    this.enemy = new Fighter({
      name: enemyData.name,
      isPlayer: false,
      facing: -1,
      x: 120,
      maxHp: Math.floor(enemyData.maxHp * scaleFactor),
      maxEnergy: 80,
      attack: Math.floor(enemyData.attack * scaleFactor),
      defense: Math.floor(enemyData.defense * scaleFactor),
      speed: Math.floor(Math.min(enemyData.speed * (1 + (this.wave - 1) * 0.02), 250)),
      weaponType: enemyData.weaponType,
      weapon: enemyData.weapon,
      weaponGlow: enemyData.weaponGlow,
      eyeColor: enemyData.eyeColor,
      color: enemyData.color,
      bodyScale: enemyData.bodyScale || 1,
      specials: enemyData.specials || [],
    });

    this.enemy.onSound((s) => this.game.audio.play(s));

    // AI difficulty scales with wave
    const aiDiff = Math.min(0.95, enemyData.aiDifficulty + (this.wave - 1) * 0.02);
    this.ai = new AI(this.enemy, aiDiff, enemyData.aiStyle);

    // Reset per-fight combo tracking
    this.currentCombo = 0;
  }

  _pickEnemy() {
    // Wave 1-3 from chapter 0, 4-6 from chapter 1, etc.
    const chapterIndex = Math.min(Math.floor((this.wave - 1) / 3), CHAPTERS.length - 1);
    const chapter = CHAPTERS[chapterIndex];
    // Pick from non-boss stages
    const nonBossStages = chapter.stages.filter(s => !s.isBoss);
    const stage = nonBossStages[Math.floor(Math.random() * nonBossStages.length)];
    return stage.enemy;
  }

  _pickBoss() {
    // Pick a random boss from all available chapters up to current progression
    const maxChapter = Math.min(Math.floor((this.wave - 1) / 3), CHAPTERS.length - 1);
    const bosses = [];
    for (let i = 0; i <= maxChapter; i++) {
      const bossStage = CHAPTERS[i].stages.find(s => s.isBoss);
      if (bossStage) bosses.push(bossStage.enemy);
    }
    if (bosses.length === 0) return this._pickEnemy();
    return bosses[Math.floor(Math.random() * bosses.length)];
  }

  // ── UPDATE ──

  update(dt) {
    const r = this.game.renderer;
    const input = this.game.input;

    // Hit freeze
    if (this.hitFreeze > 0) {
      this.hitFreeze -= dt;
      dt *= 0.1;
    }

    this.timer += dt;

    // Escape to quit (forfeit arena run)
    if (input.isKeyJustPressed('Escape')) {
      this.game.endArena({
        kills: this.kills, waves: this.wave, score: this.score,
        bestCombo: this.maxCombo, gold: Math.floor(this.score / 10), xp: this.wave * 15,
      });
      return;
    }

    switch (this.state) {
      case 'intro':    this._updateIntro(dt); break;
      case 'nextWave': this._updateNextWave(dt); break;
      case 'fight':    this._updateFight(dt, input); break;
      case 'break':    this._updateBreak(dt); break;
      case 'death':    this._updateDeath(dt); break;
      case 'result':   this._updateResult(dt, input); break;
    }

    this._draw(r, input);
  }

  _updateIntro(dt) {
    if (this.timer > 2000) {
      this.state = 'fight';
      this.timer = 0;
    }
  }

  _updateNextWave(dt) {
    if (this.timer > 2000) {
      this.state = 'fight';
      this.timer = 0;
    }
  }

  _updateFight(dt, input) {
    this.totalTime += dt;

    this._handleInput(dt, input);

    this.player.update(dt);
    this.enemy.update(dt);

    this.ai.update(dt, this.player);

    // Face each other
    this.player.facing = this.player.x < this.enemy.x ? 1 : -1;
    this.enemy.facing = this.enemy.x < this.player.x ? 1 : -1;

    // Clamp positions
    const arenaHalf = 250;
    this.player.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.player.x));
    this.enemy.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.enemy.x));

    // Push apart
    const dist = Math.abs(this.player.x - this.enemy.x);
    if (dist < 30) {
      const push = (30 - dist) / 2;
      if (this.player.x < this.enemy.x) {
        this.player.x -= push;
        this.enemy.x += push;
      } else {
        this.player.x += push;
        this.enemy.x -= push;
      }
    }

    // Hit detection
    this._checkHits();

    // Combo display
    if (this.comboDisplayTimer > 0) {
      this.comboDisplayTimer -= dt;
      if (this.comboDisplayTimer <= 0) this.comboDisplay = 0;
    }

    // Screen shake decay
    this.screenShake.intensity *= 0.9;
    this.screenFlash.alpha *= 0.92;

    // Check for fight end
    if (this.enemy.hp <= 0) {
      this._onEnemyDefeated();
    } else if (this.player.hp <= 0) {
      this._onPlayerDeath();
    }
  }

  _updateBreak(dt) {
    // 3 second break between waves
    if (this.timer > 3000) {
      this._nextWave();
      this.state = 'nextWave';
      this.timer = 0;
    }
  }

  _updateDeath(dt) {
    if (this.timer > 2000) {
      this.state = 'result';
      this.timer = 0;
      this.resultTimer = 0;
      this.game.audio.play('defeat');
    }
  }

  _updateResult(dt, input) {
    this.resultTimer += dt;
    if (this.resultTimer > 1500) {
      if (input.taps.length > 0 || input.isKeyJustPressed('Space') || input.isKeyJustPressed('Enter')) {
        this.game.endArena({
          waves: this.wave - 1,
          score: this.score,
          kills: this.kills,
          bestCombo: this.bestCombo,
          gold: Math.floor(this.score / 10),
          xp: (this.wave - 1) * 15,
          time: this.totalTime,
        });
      }
    }
  }

  _onEnemyDefeated() {
    this.kills++;
    this.killStreak++;

    // Score: base 100 + wave bonus, times multiplier
    const waveScore = Math.floor((100 + this.wave * 20) * this.scoreMultiplier);
    this.score += waveScore;

    // Track best combo
    if (this.currentCombo > this.bestCombo) this.bestCombo = this.currentCombo;
    if (this.maxCombo > this.bestCombo) this.bestCombo = this.maxCombo;

    this.game.audio.play('ko');
    this.screenFlash = { color: '#ffffff', alpha: 0.5 };
    this.screenShake.intensity = 10;

    // Heal 20% between rounds
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.floor(this.player.maxHp * 0.2));
    this.player.energy = this.player.maxEnergy;

    // Reset player position and state for next fight
    this.player.x = -120;
    this.player.velX = 0;
    this.player.state = STATES.IDLE;
    this.player.hitstun = 0;
    this.player.blockstun = 0;
    this.player.invulnFrames = 0;
    this.player.hitEffects = [];
    this.player.activeHit = null;
    this.player.hitThisSwing = false;
    this.player.isBlocking = false;
    this.player.isDodging = false;

    this.state = 'break';
    this.timer = 0;
  }

  _onPlayerDeath() {
    if (this.currentCombo > this.bestCombo) this.bestCombo = this.currentCombo;
    if (this.maxCombo > this.bestCombo) this.bestCombo = this.maxCombo;

    this.screenFlash = { color: '#ff0000', alpha: 0.5 };
    this.screenShake.intensity = 10;

    this.state = 'death';
    this.timer = 0;
  }

  // ── INPUT ──

  _handleInput(dt, input) {
    const p = this.player;
    if (p.state === 'dead') return;

    let moving = false;

    if (input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight') || input.isButtonPressed('right')) {
      if (p.facing === 1) p.moveForward(dt); else p.moveBackward(dt);
      moving = true;
    } else if (input.isKeyDown('KeyA') || input.isKeyDown('ArrowLeft') || input.isButtonPressed('left')) {
      if (p.facing === -1) p.moveForward(dt); else p.moveBackward(dt);
      moving = true;
    }

    if (!moving && (p.state === STATES.WALK_F || p.state === STATES.WALK_B)) {
      p.stopMoving();
    }

    if (input.isKeyJustPressed('KeyJ') || input.isButtonJustPressed('light')) {
      p.attackLight();
    }
    if (input.isKeyJustPressed('KeyK') || input.isButtonJustPressed('heavy')) {
      p.attackHeavy();
    }
    if (input.isKeyJustPressed('KeyL') || input.isButtonJustPressed('kick')) {
      p.attackKick();
    }
    if (input.isKeyJustPressed('KeyU') || input.isKeyJustPressed('KeyI')) {
      p.attackHeavyKick();
    }

    if (input.isKeyDown('KeyS') || input.isKeyDown('ArrowDown') || input.isButtonPressed('block')) {
      if (p.canAct() && !p.isBlocking) p.block();
    }

    if (input.isKeyJustPressed('Space') || input.isButtonJustPressed('dodge')) {
      const dir = (input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight')) ? 'forward' : 'back';
      p.dodge(dir);
    }

    if (input.isKeyJustPressed('KeyQ') || input.isButtonJustPressed('special')) {
      p.useSpecial(0);
    }
    if (input.isKeyJustPressed('KeyE')) {
      p.useSpecial(1);
    }
  }

  // ── HIT DETECTION ──

  _checkHits() {
    // Player hits enemy
    if (this.player.activeHit && !this.player.hitThisSwing) {
      const hit = this.player.activeHit;
      const hb = hit.hitbox;
      const px = this.player.x + hb.x * this.player.facing;
      const py = hb.y;
      const ex = this.enemy.x;
      const ey = 0;

      if (Math.abs(px - ex) < hb.w && Math.abs(py - ey) < hb.h + 20) {
        const dmg = this.enemy.takeDamage(hit.damage, hit.kb, hit.hitstun, hit.isCrit);
        this.player.hitThisSwing = true;
        this.player.activeHit = null;
        this.totalDamageDealt += dmg;
        this.currentCombo++;
        this.comboDisplay = this.currentCombo;
        this.comboDisplayTimer = 1500;
        if (this.currentCombo > this.maxCombo) this.maxCombo = this.currentCombo;

        this.hitFreeze = hit.kb >= 10 ? 80 : 40;
        this.screenShake.intensity = Math.min(8, hit.kb * 0.5);
        if (hit.isCrit) {
          this.screenFlash = { color: '#ffff00', alpha: 0.3 };
        }
      }
    }

    // Enemy hits player
    if (this.enemy.activeHit && !this.enemy.hitThisSwing) {
      const hit = this.enemy.activeHit;
      const hb = hit.hitbox;
      const ex = this.enemy.x + hb.x * this.enemy.facing;
      const ey = hb.y;
      const px = this.player.x;
      const py = 0;

      if (Math.abs(ex - px) < hb.w && Math.abs(ey - py) < hb.h + 20) {
        this.player.takeDamage(hit.damage, hit.kb, hit.hitstun, hit.isCrit);
        this.enemy.hitThisSwing = true;
        this.enemy.activeHit = null;
        this.currentCombo = 0;
        this.screenShake.intensity = Math.min(5, hit.kb * 0.3);
        this.screenFlash = { color: '#ff0000', alpha: 0.15 };
      }
    }
  }

  // ── DRAWING ──

  _draw(r, input) {
    const W = r.W, H = r.H;
    const ctx = r.ctx;

    // Shake offset
    const shakeX = (Math.random() - 0.5) * this.screenShake.intensity;
    const shakeY = (Math.random() - 0.5) * this.screenShake.intensity;
    ctx.save();
    ctx.translate(shakeX, shakeY);

    // Background
    r.drawFightBackground(this.currentBackground, this.timer + this.totalTime);

    // Draw fighters
    if (this.state !== 'result') {
      this._drawFighter(r, this.player);
      if (this.state !== 'break' || this.timer < 500) {
        this._drawFighter(r, this.enemy);
      }
    }

    // Hit effects
    this._drawHitEffects(r, this.player);
    if (this.enemy) this._drawHitEffects(r, this.enemy);

    ctx.restore();

    // Vignette
    r.drawVignette();

    // Screen flash
    if (this.screenFlash.alpha > 0.01) {
      r.drawScreenFlash(this.screenFlash.color, this.screenFlash.alpha);
    }

    // HUD
    this._drawHUD(r);

    // Touch controls
    if (this.state === 'fight') {
      this.controls.resize();
      this.controls.draw();
    }

    // State overlays
    if (this.state === 'intro') {
      this._drawIntro(r);
    } else if (this.state === 'nextWave') {
      this._drawNextWave(r);
    } else if (this.state === 'break') {
      this._drawBreak(r);
    } else if (this.state === 'death' || this.state === 'result') {
      this._drawResult(r);
    }
  }

  _drawFighter(r, fighter) {
    const rx = fighter.getRenderX(r);
    const ry = fighter.getRenderY(r);

    if (fighter.invulnFrames > 0 && Math.sin((this.timer + this.totalTime) * 0.02) > 0) return;

    r.drawSkeleton(
      fighter.skeleton,
      rx, ry,
      fighter.facing,
      fighter.color,
      fighter.weaponGlow,
      fighter.bodyScale,
      fighter.features || {},
    );
  }

  _drawHitEffects(r, fighter) {
    for (const eff of fighter.hitEffects) {
      const progress = eff.timer / eff.maxTime;
      const rx = r.W / 2 + (fighter.x + eff.x * fighter.facing) * r.scale;
      const ry = r.groundY + eff.y * r.scale;
      r.drawHitSpark(rx, ry, eff.size, eff.color, progress);
    }
  }

  _drawHUD(r) {
    const W = r.W, H = r.H;
    const barW = Math.min(200, W * 0.3);
    const barH = 14;
    const pad = 15;

    // Player HP
    r.drawBar(pad, pad, barW, barH, this.player.hp / this.player.maxHp, '#00aaff', 'rgba(0,0,0,0.5)', '#225577');
    r.drawText(this.player.name, pad + barW / 2, pad + barH / 2, {
      size: 9, color: '#fff', font: 'monospace',
    });

    // Player energy
    r.drawBar(pad, pad + barH + 4, barW * 0.7, 6, this.player.energy / this.player.maxEnergy, '#ffaa00', 'rgba(0,0,0,0.3)');

    // Enemy HP (only during fight/break states with enemy alive)
    if (this.enemy && this.state !== 'result') {
      r.drawBar(W - pad - barW, pad, barW, barH, this.enemy.hp / this.enemy.maxHp, '#ff3333', 'rgba(0,0,0,0.5)', '#772222');
      r.drawText(this.enemy.name, W - pad - barW / 2, pad + barH / 2, {
        size: 9, color: '#fff', font: 'monospace',
      });
      r.drawBar(W - pad - barW * 0.7, pad + barH + 4, barW * 0.7, 6, this.enemy.energy / this.enemy.maxEnergy, '#ffaa00', 'rgba(0,0,0,0.3)');
    }

    // Arena HUD: wave, score, streak, timer
    const hudY = pad + barH + 20;

    r.drawText(`WAVE ${this.wave}`, W / 2, pad + 6, {
      size: 14, color: '#cc0066', style: 'bold', font: 'monospace',
      shadow: '#ff0066', shadowBlur: 8,
    });

    // Boss indicator
    if (this.wave % 5 === 0) {
      r.drawText('BOSS', W / 2, pad + 22, {
        size: 10, color: '#ff2200', style: 'bold', font: 'monospace',
      });
    }

    // Score and multiplier
    r.drawText(`Score: ${this.score}  x${this.scoreMultiplier.toFixed(1)}`, W / 2, hudY + 8, {
      size: 10, color: '#ffaa44', font: 'monospace',
    });

    // Kill streak
    if (this.killStreak > 1) {
      r.drawText(`Streak: ${this.killStreak}`, W / 2, hudY + 22, {
        size: 10, color: '#ff6644', font: 'monospace',
      });
    }

    // Timer
    const secs = Math.floor(this.totalTime / 1000);
    const mins = Math.floor(secs / 60);
    const secStr = String(secs % 60).padStart(2, '0');
    r.drawText(`${mins}:${secStr}`, W / 2, H - 12, {
      size: 10, color: '#665544', font: 'monospace',
    });

    // Combo display
    if (this.comboDisplay > 1) {
      const cAlpha = Math.min(1, this.comboDisplayTimer / 500);
      r.drawText(`${this.comboDisplay} HIT COMBO!`, W / 2, H * 0.22, {
        size: Math.min(24, 16 + this.comboDisplay * 2), color: '#ffaa00',
        style: 'bold', alpha: cAlpha, font: 'monospace',
        shadow: '#ff6600', shadowBlur: 10,
      });
    }
  }

  _drawIntro(r) {
    const W = r.W, H = r.H;
    const alpha = Math.min(1, this.timer / 500);

    r.drawText('ARENA MODE', W / 2, H * 0.28, {
      size: 34, color: '#cc0066', style: 'bold', alpha,
      shadow: '#ff0066', shadowBlur: 20,
    });
    r.drawText('Endless Survival', W / 2, H * 0.38, {
      size: 16, color: '#aa4466', font: 'monospace', alpha,
    });
    r.drawText(`Wave ${this.wave} — ${this.enemy.name}`, W / 2, H * 0.5, {
      size: 14, color: '#886655', font: 'monospace', alpha,
    });
  }

  _drawNextWave(r) {
    const W = r.W, H = r.H;
    const alpha = Math.min(1, this.timer / 300);

    r.drawText(`WAVE ${this.wave}`, W / 2, H * 0.3, {
      size: 28, color: '#cc0066', style: 'bold', alpha,
      shadow: '#ff0066', shadowBlur: 15,
    });

    if (this.wave % 5 === 0) {
      r.drawText('BOSS FIGHT', W / 2, H * 0.4, {
        size: 16, color: '#ff2200', style: 'bold', alpha, font: 'monospace',
      });
    }

    r.drawText(this.enemy.name, W / 2, H * 0.48, {
      size: 16, color: this.enemy.eyeColor, style: 'bold', alpha, font: 'monospace',
    });
  }

  _drawBreak(r) {
    const W = r.W, H = r.H;
    const alpha = Math.min(1, this.timer / 300);
    const pulse = 0.7 + Math.sin(this.timer * 0.005) * 0.3;

    r.drawText('NEXT CHALLENGER', W / 2, H * 0.35, {
      size: 26, color: '#cc0066', style: 'bold', alpha: alpha * pulse,
      shadow: '#ff0066', shadowBlur: 15,
    });

    const countdown = Math.ceil((3000 - this.timer) / 1000);
    r.drawText(`${countdown}`, W / 2, H * 0.48, {
      size: 40, color: '#ffaa00', style: 'bold', alpha,
      shadow: '#ff6600', shadowBlur: 20,
    });

    // Show heal
    r.drawText('+20% HP', W / 2, H * 0.58, {
      size: 14, color: '#44ff88', font: 'monospace', alpha: alpha * 0.8,
    });
  }

  _drawResult(r) {
    const W = r.W, H = r.H;
    const alpha = Math.min(1, (this.state === 'death' ? this.timer : this.resultTimer) / 500);

    // Overlay
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.7)', alpha);

    r.drawText('ARENA OVER', W / 2, H * 0.15, {
      size: 32, color: '#cc0066', style: 'bold', alpha,
      shadow: '#ff0066', shadowBlur: 20,
    });

    const wavesCompleted = Math.max(0, this.wave - 1);
    const goldReward = Math.floor(this.score / 10);
    const xpReward = wavesCompleted * 15;

    const stats = [
      `Waves Survived: ${wavesCompleted}`,
      `Total Score: ${this.score}`,
      `Enemies Defeated: ${this.kills}`,
      `Best Combo: ${this.bestCombo}`,
      `Kill Streak: ${this.killStreak}`,
      '',
      `Gold Earned: +${goldReward}`,
      `XP Earned: +${xpReward}`,
    ];

    stats.forEach((s, i) => {
      if (!s) return;
      const isReward = s.startsWith('Gold') || s.startsWith('XP');
      r.drawText(s, W / 2, H * 0.3 + i * 22, {
        size: 13, color: isReward ? '#ffcc44' : '#ccaa77', font: 'monospace', alpha,
      });
    });

    const secs = Math.floor(this.totalTime / 1000);
    const mins = Math.floor(secs / 60);
    const secStr = String(secs % 60).padStart(2, '0');
    r.drawText(`Time: ${mins}:${secStr}`, W / 2, H * 0.3 + stats.length * 22, {
      size: 11, color: '#887766', font: 'monospace', alpha,
    });

    if (this.state === 'result' && this.resultTimer > 1500) {
      r.drawText('Tap to continue', W / 2, H * 0.82, {
        size: 13, color: '#887766', font: 'monospace',
        alpha: 0.5 + Math.sin(this.resultTimer * 0.004) * 0.3,
      });
    }
  }
}
