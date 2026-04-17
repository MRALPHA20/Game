// ── Arena Scene — Endless Survival Mode ─────────────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import AI from '../fighter/AI.js';
import TouchControls from '../ui/TouchControls.js';
import Weather from '../core/Weather.js';
import { loadSave, writeSave, addGems } from '../core/Save.js';
import { getSkinById, applySkinStats } from '../data/Skins.js';
import { getSkillBonuses } from '../data/Skills.js';
import { getEquipmentStats } from '../data/Equipment.js';
import { CHAPTERS } from '../data/Enemies.js';

const BACKGROUNDS = ['dojo', 'forest', 'temple', 'volcano', 'throne', 'cemetery', 'nightCity', 'snowMountain', 'underwater'];

const POWER_UPS = [
  { id: 'atk', name: 'Attack Boost', desc: '+15% Damage', icon: '⚔️' },
  { id: 'def', name: 'Iron Skin', desc: '+15% Defense', icon: '🛡️' },
  { id: 'spd', name: 'Swiftness', desc: '+10% Speed', icon: '⚡' },
  { id: 'life', name: 'Lifesteal', desc: 'Heal 5% on hit', icon: '🩸' },
  { id: 'heal', name: 'Full Heal', desc: 'Restore all HP', icon: '💚' },
  { id: 'energy', name: 'Chi Focus', desc: '+50% Energy Regen', icon: '🔥' },
];

export default class ArenaScene {
  game: any;
  wave: number;
  score: number;
  kills: number;
  killStreak: number;
  totalTime: number;
  bestCombo: number;
  currentCombo: number;
  impactWaves: any[];
  particles: any[];
  screenShake: { intensity: number };
  screenFlash: { color: string; alpha: number };
  impactFrameAlpha: number;
  aberrationIntensity: number;
  floatingText: any[];
  currentBackground: string;
  controls: TouchControls;
  weather: Weather;
  state: 'intro' | 'fight' | 'powerup' | 'break' | 'result';
  timer: number;
  hitFreeze: number;
  buffs: { attack: number; defense: number; speed: number; lifesteal: number; energyRegen: number };
  pendingPowerups: any[];
  player!: Fighter;
  enemy!: Fighter;
  ai!: AI;

  constructor(game: any) {
    this.game = game;
    this.wave = 0;
    this.score = 0;
    this.kills = 0;
    this.killStreak = 0;
    this.totalTime = 0;
    this.bestCombo = 0;
    this.currentCombo = 0;
    this.impactWaves = [];
    this.particles = [];
    this.screenShake = { intensity: 0 };
    this.screenFlash = { color: '#fff', alpha: 0 };
    this.impactFrameAlpha = 0;
    this.aberrationIntensity = 0;
    this.floatingText = [];
    this.currentBackground = BACKGROUNDS[0];
    this.controls = new TouchControls(game);
    this.weather = new Weather(game.renderer);
    this.weather.setWeather(this.currentBackground);
    this.state = 'intro';
    this.timer = 0;
    this.hitFreeze = 0;
    
    // Arena Buffs
    this.buffs = { attack: 1, defense: 1, speed: 1, lifesteal: 0, energyRegen: 1 };
    this.pendingPowerups = [];

    this._setupPlayer();
    this._nextWave();
  }

  _setupPlayer() {
    const save = loadSave() as any;
    const skin = getSkinById(save.selectedSkin || save.selectedCharacter || 'ronin') as any;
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
      color: skin.color, bodyScale: skin.bodyScale, features: skin.features, passive: skin.passive,
      specials: save.activeSkills.length > 0 ? save.activeSkills : skin.specials,
      skillEvolutions: save.skillEvolutions,
      skillBonuses: skillBonuses,
      elements: equipStats.elements,
      traits: equipStats.traits,
      pet: equipStats.pet,
    });
    this.player.onSound((s: any) => this.game.audio.play(s));
    this.controls.setSpecials(this.player.specials);
  }

  _nextWave() {
    this.wave++;
    if ((this.wave - 1) % 5 === 0) {
      this.currentBackground = BACKGROUNDS[Math.floor((this.wave-1)/5) % BACKGROUNDS.length];
      this.weather.setWeather(this.currentBackground);
    }

    const isBossWave = this.wave % 5 === 0;
    const enemyData = (isBossWave ? this._pickBoss() : this._pickEnemy()) as any;

    // Diminishing-returns scaling. Old curve was linear +10%/wave meaning
    // wave 40 had 4.9× ATK and one-shot everything. New curve (logarithmic
    // for HP, sqrt for damage) tops out around wave 50:
    //   wave  1 → HP×1.35, ATK×1.08
    //   wave  5 → HP×2.35, ATK×1.30
    //   wave 10 → HP×2.82, ATK×1.47
    //   wave 20 → HP×3.32, ATK×1.70
    //   wave 50 → HP×4.02, ATK×2.17
    // Boss waves add +25% HP / +10% ATK on top.
    const w = this.wave;
    const hpMult  = 0.9 + Math.log2(w + 1) * 0.55;
    const atkMult = 0.9 + Math.sqrt(Math.max(0, w)) * 0.18;
    const bossBonusHp = isBossWave ? 1.25 : 1.0;
    const bossBonusAtk = isBossWave ? 1.10 : 1.0;

    this.enemy = new Fighter({
      name: enemyData.name, x: 120, facing: -1,
      maxHp:   Math.floor(enemyData.maxHp  * hpMult  * bossBonusHp),
      attack:  Math.floor(enemyData.attack * atkMult * bossBonusAtk),
      defense: Math.floor(enemyData.defense * (1 + Math.sqrt(Math.max(0, w - 1)) * 0.15)),
      speed:   Math.min(260, Math.floor(enemyData.speed + Math.min(60, (w - 1) * 1.4))),
      weaponType: enemyData.weaponType, weapon: enemyData.weapon, weaponGlow: enemyData.weaponGlow,
      color: enemyData.color, eyeColor: enemyData.eyeColor, bodyScale: enemyData.bodyScale || 1,
      specials: enemyData.specials || [],
    });
    this.enemy.onSound((s: any) => this.game.audio.play(s));
    this.ai = new AI(this.enemy, Math.min(0.95, 0.45 + Math.sqrt(w) * 0.08), enemyData.aiStyle || 'balanced');
    this.currentCombo = 0;
  }

  _pickEnemy() {
    const chapter = CHAPTERS[Math.min(Math.floor((this.wave-1)/3), CHAPTERS.length-1)];
    const stages = chapter.stages.filter((s: any) => !s.isBoss);
    return stages[Math.floor(Math.random()*stages.length)].enemy;
  }

  _pickBoss() {
    const chapter = CHAPTERS[Math.min(Math.floor((this.wave-1)/5), CHAPTERS.length-1)];
    return (chapter.stages.find((s: any) => s.isBoss) as any).enemy;
  }

  update(dt: any) {
    const r = this.game.renderer;
    const input = this.game.input;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * (dt / 1000); p.y += p.vy * (dt / 1000);
      p.life -= dt; if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingText.length - 1; i >= 0; i--) {
        const ft = this.floatingText[i];
        ft.y -= 40 * (dt / 1000);
        ft.life -= dt;
        if (ft.life <= 0) this.floatingText.splice(i, 1);
    }

    for (let i = this.impactWaves.length - 1; i >= 0; i--) {
      this.impactWaves[i].progress += dt / 400;
      if (this.impactWaves[i].progress >= 1) this.impactWaves.splice(i, 1);
    }

    if (this.hitFreeze > 0) { this.hitFreeze -= dt; dt *= 0.1; }
    this.timer += dt;

    this.weather.update(dt, [this.player, this.enemy]);

    if (input.isKeyJustPressed('Escape')) {
      this.game.endArena({ kills: this.kills, waves: this.wave-1, score: this.score, bestCombo: this.bestCombo, gold: Math.floor(this.score/10), xp: this.kills*10 });
      return;
    }

    switch (this.state) {
      case 'intro': if (this.timer > 2000) { this.state = 'fight'; this.timer = 0; } break;
      case 'fight': this._updateFight(dt, input); break;
      case 'powerup': this._updatePowerup(input); break;
      case 'break': if (this.timer > 2000) { this._nextWave(); this.state = 'fight'; this.timer = 0; } break;
      case 'result': this._updateResult(dt, input); break;
    }
    this._draw(r, input);
  }

  _updateFight(dt: any, input: any) {
    this.totalTime += dt;
    this._handleInput(dt, input);
    this.player.update(dt);
    this.enemy.update(dt);
    this.ai.update(dt, this.player);

    const arenaHalf = 250;
    this.player.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.player.x));
    this.enemy.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.enemy.x));

    this._checkHits();
    this.screenShake.intensity *= 0.9;
    (this.screenShake as any).x = ((this.screenShake as any).x || 0) * 0.8;
    (this.screenShake as any).y = ((this.screenShake as any).y || 0) * 0.8;
    this.impactFrameAlpha *= 0.7;
    this.aberrationIntensity *= 0.8;

    if (this.enemy.hp <= 0) {
      this.kills++; this.score += 100 * this.wave;

      // Boss wave: reward 1 gem so the gacha currency feels earned.
      if (this.wave % 5 === 0) {
        addGems(1);
        const rx = this.game.renderer.W / 2;
        const ry = this.game.renderer.H * 0.3;
        this._spawnFloatingText(rx, ry, '+1 GEM', '#00ffff', 22);
      }

      this.state = (this.wave % 3 === 0) ? 'powerup' : 'break';
      this.timer = 0;
      if (this.state === 'powerup') this._generatePowerups();
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.2);
    } else if (this.player.hp <= 0) {
      this.state = 'result'; this.timer = 0;
    }
  }

  _generatePowerups() {
    const pool = [...POWER_UPS];
    this.pendingPowerups = [];
    for (let i = 0; i < 3; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      this.pendingPowerups.push(pool.splice(idx, 1)[0]);
    }
  }

  _updatePowerup(input: any) {
    const r = this.game.renderer;
    const W = r.W, H = r.H;
    const btnW = 180, btnH = 60;
    this.pendingPowerups.forEach((p: any, i: any) => {
      const bx = W/2 - btnW/2, by = H*0.4 + i*70;
      if (input.getTapInRegion(bx, by, btnW, btnH)) {
        this._applyPowerup(p.id);
        this.state = 'break'; this.timer = 0;
        this.game.audio.play('victory');
      }
    });
  }

  _applyPowerup(id: any) {
    switch(id) {
      case 'atk': this.player.attack *= 1.15; break;
      case 'def': this.player.defense *= 1.15; break;
      case 'spd': this.player.speed *= 1.1; break;
      case 'life': this.buffs.lifesteal += 0.05; break;
      case 'heal': this.player.hp = this.player.maxHp; break;
      case 'energy': (this.player as any).energyRegen *= 1.5; break;
    }
  }

  cleanup() {
    this.player?.destroy();
    this.enemy?.destroy();
  }

  _handleInput(dt: any, input: any) {
    const p = this.player;
    if (p.state === STATES.DEAD) return;
    const canAct = p.canAct();

    if (canAct) {
      if (input.consumeAction('jump') || input.consumeBuffer('ArrowUp') || input.consumeBuffer('button_jump')) p.jump();
      if (input.consumeAction('light') || input.consumeBuffer('button_light')) p.attackLight();
      if (input.consumeAction('heavy') || input.consumeBuffer('button_heavy')) p.attackHeavy();

      let move = 0;
      if (input.isActionDown('moveLeft')  || input.isKeyDown('ArrowLeft'))  move = -1;
      if (input.isActionDown('moveRight') || input.isKeyDown('ArrowRight')) move = 1;
      const touch = this.controls.getMovement();
      if (touch !== 0) move = touch;
      const spcDir: any = move === 0 ? 'neutral' : (move === p.facing ? 'forward' : 'backward');
      if (input.consumeAction('kick')  || input.consumeBuffer('button_kick'))  {
        if (spcDir === 'forward' && Math.abs(p.x - this.enemy.x) < 50 && !p.airborne) p.grabThrow(this.enemy);
        else p.attackKick();
      }

      if (input.consumeAction('special1') || input.consumeBuffer('button_special1')) p.useSpecial(0, spcDir);
      if (input.consumeAction('special2') || input.consumeBuffer('button_special2')) p.useSpecial(1, spcDir);
      if (input.consumeAction('special3') || input.consumeBuffer('button_special3')) p.useSpecial(2, spcDir);
    }

    let move = 0;
    if (input.isActionDown('moveLeft')  || input.isKeyDown('ArrowLeft'))  move = -1;
    if (input.isActionDown('moveRight') || input.isKeyDown('ArrowRight')) move = 1;
    const touch = this.controls.getMovement();
    if (touch !== 0) move = touch;

    if (move !== 0) {
      if (move === p.facing) p.moveForward(dt);
      else p.moveBackward(dt);
    } else p.stopMoving();

    if (input.isActionDown('block') || this.controls.isBlocking()) p.block();

    if (canAct && (input.consumeAction('dodge') || this.controls.isDodging())) {
      p.dodge(move === -p.facing ? 'back' : 'forward');
    }
  }

  _checkHits() {
    [this.player, this.enemy].forEach(f => {
      if (f.activeHit && !(f as any).hitThisSwing) {
        const target = f === this.player ? this.enemy : this.player;
        const hb = f.activeHit.hitbox;
        const hitX = f.x + hb.x * f.facing;
        const hitY = hb.y + (f.airY || 0);
        const targetY = target.airY || 0;

        if (Math.abs(hitX - target.x) < hb.w && Math.abs(hitY - targetY) < hb.h + 20) {
          const dmg = target.takeDamage(f.activeHit.damage, f.activeHit.kb, f.activeHit.hitstun, f.activeHit.isCrit, f);
          (f as any).hitThisSwing = true;
          
          const screenX = this.game.renderer.W/2 + target.x*this.game.renderer.scale;
          const screenY = this.game.renderer.groundY + target.airY*this.game.renderer.scale - 80*this.game.renderer.scale;

          if ((target as any).justPerfectDodged) {
              (target as any).justPerfectDodged = false;
              this.hitFreeze = 500; // Witch time effect
              this.aberrationIntensity = 10;
              this._spawnFloatingText(screenX, screenY, 'PERFECT DODGE!', '#ff00ff', 24);
              this.game.audio.play('dodge'); // Or a dedicated sound
          } else if (target.isBlocking && (target as any).parryWindow > 0) {
              this._spawnFloatingText(screenX, screenY, 'PARRY!', '#00ffff', 24);
          } else if (target.isBlocking) {
              this._spawnFloatingText(screenX, screenY, 'BLOCK', '#aaaaaa', 16);
          } else if (dmg > 0) {
              const color = f.activeHit.isCrit ? '#ff0000' : '#ffffff';
              const size = f.activeHit.isCrit ? 26 : 20;
              this._spawnFloatingText(screenX, screenY, Math.floor(dmg).toString() + (f.activeHit.isCrit ? '!' : ''), color, size);
              
              if ((target as any).lastReaction) {
                this._spawnFloatingText(screenX, screenY - 30, (target as any).lastReaction, '#ffff00', 24);
                this.game.audio.play('special');
              }

              this._spawnParticles(screenX, screenY, (f as any).color || (f === this.player ? '#ff4400' : '#ffffff'), 8);
              this.screenShake.intensity = Math.min(8, f.activeHit.kb * 0.5);
              (this.screenShake as any).x = f.facing;
              (this.screenShake as any).y = target.airborne ? -0.35 : -0.15;

              if (f.activeHit.kb >= 8) {
                this.impactWaves.push({ x: screenX, y: screenY, radius: 40 + f.activeHit.kb * 3, progress: 0, color: f.activeHit.isCrit ? '#ffff44' : '#ffffff' });
              }

              if (f.activeHit.isCrit || f.activeHit.kb >= 12) {
                this.impactFrameAlpha = 0.3; this.aberrationIntensity = 10; this.hitFreeze = 80;
                this.game.renderer.drawInvertedFrame(50);
              }
              if (f.activeHit.isCounter || (target as any).lastHitMeta?.counterHit) {
                this._spawnFloatingText(screenX, screenY - 28, 'COUNTER!', '#00ddff', 22);
                this.hitFreeze = Math.max(this.hitFreeze, 90);
                this.impactFrameAlpha = Math.max(this.impactFrameAlpha, 0.28);
              }
              if ((target as any).lastHitMeta?.wallBounce) {
                this.hitFreeze = Math.max(this.hitFreeze, 110);
                this.game.audio.play('wallBounce');
              } else if (!f.activeHit.isCrit && f.activeHit.kb < 12 && !(f.activeHit.isCounter || (target as any).lastHitMeta?.counterHit)) {
                this.hitFreeze = 40;
              }
          }

          if (dmg > 0) {
            if (f === this.player) this.game.input.vibrate(f.activeHit.isCrit ? 35 : 12);
            else this.game.input.vibrate(18); // Player was hit
          }

          if (f === this.player && dmg > 0) {
            this.currentCombo++; this.bestCombo = Math.max(this.bestCombo, this.currentCombo);
            if (this.buffs.lifesteal > 0) this.player.hp = Math.min(this.player.maxHp, this.player.hp + dmg * this.buffs.lifesteal);
          }
        }
      }
    });
  }

  _spawnParticles(x: any, y: any, color: any, count: any) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 150;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: 1.5 + Math.random() * 2, color, alpha: 1, life: 400, maxLife: 400
      });
    }
  }

  _spawnFloatingText(x: any, y: any, text: any, color: any, size = 18) {
    this.floatingText.push({ x, y, text, color, size, life: 1000, maxLife: 1000 });
  }

  _updateResult(dt: any, input: any) {
    if (this.timer > 1500 && (input.isKeyJustPressed('Space') || input.getTapInRegion(0,0,2000,2000))) {
      this.game.endArena({ kills: this.kills, waves: this.wave-1, score: this.score, bestCombo: this.bestCombo, gold: Math.floor(this.score/10), xp: this.kills*10 });
    }
  }

  _draw(r: any, input: any) {
    const W = r.W, H = r.H;
    r.drawFightBackground(this.currentBackground, this.timer + this.totalTime);
    r.drawSkeleton(this.player.skeleton, this.player.getRenderX(r), this.player.getRenderY(r), this.player.facing, (this.player as any).color, (this.player as any).weaponGlow, (this.player as any).bodyScale, (this.player as any).features);
    if ((this.player as any).pet) r.drawPet(this.player.getRenderX(r), this.player.getRenderY(r), this.player.facing, (this.player as any).pet.color || '#fff', this.timer + this.totalTime);
    if (this.state !== 'break' && this.state !== 'powerup') {
      r.drawSkeleton(this.enemy.skeleton, this.enemy.getRenderX(r), this.enemy.getRenderY(r), this.enemy.facing, (this.enemy as any).color, (this.enemy as any).weaponGlow, (this.enemy as any).bodyScale, (this.enemy as any).features);
      if ((this.enemy as any).pet) r.drawPet(this.enemy.getRenderX(r), this.enemy.getRenderY(r), this.enemy.facing, (this.enemy as any).pet.color || '#fff', this.timer + this.totalTime);
    }
    r.drawParticles(this.particles);
    this.weather.draw();

    this.impactWaves.forEach((w: any) => r.drawImpactWave(w.x, w.y, w.radius, w.progress, w.color));

    this.floatingText.forEach((ft: any) => {
        r.drawText(ft.text, ft.x, ft.y, {
            size: ft.size * r.scale, color: ft.color, style: 'bold italic',
            alpha: ft.life / 1000, shadow: '#000', shadowBlur: 4
        });
    });

    if (this.screenShake.intensity > 0.1) r.drawScreenShake(this.screenShake.intensity, (this.screenShake as any).x || 0, (this.screenShake as any).y || 0);

    if (this.impactFrameAlpha > 0.01) r.drawImpactFrame(this.impactFrameAlpha);
    if (this.aberrationIntensity > 0.1) r.applyChromaticAberration(this.aberrationIntensity);

    this._drawHUD(r);
    if (this.state === 'powerup') this._drawPowerupSelection(r);
    if (this.state === 'result') {
      r.drawRect(0,0,W,H,'rgba(0,0,0,0.7)');
      r.drawText('ARENA OVER', W/2, H*0.3, { size: 40, color: '#cc0066', style: 'bold' });
      r.drawText(`Waves: ${this.wave-1} | Score: ${this.score}`, W/2, H*0.5, { size: 20, color: '#fff' });
      r.drawText('TAP TO CONTINUE', W/2, H*0.8, { size: 14, color: '#aaa' });
    }
  }

  _drawHUD(r: any) {
    const W = r.W, H = r.H;
    const BAR_W = 200;
    // HP bar
    r.drawRect(20, 20, BAR_W, 12, '#333');
    r.drawRect(20, 20, BAR_W * Math.max(0, this.player.hp / this.player.maxHp), 12, '#44ff44');
    r.drawText(this.player.name, 20, 14, { size: 8, color: '#aaffaa', align: 'left' });
    // Energy bar
    const energyFrac = Math.max(0, Math.min(1, this.player.energy / this.player.maxEnergy));
    r.drawRect(20, 36, BAR_W, 6, '#222');
    r.drawRect(20, 36, BAR_W * energyFrac, 6, '#4488ff');
    // Passive indicator
    const passive = (this.player as any).passive;
    if (passive?.name) {
      r.drawText(`✦ ${passive.name}`, 20, 50, { size: 8, color: '#8888ff', align: 'left', font: 'monospace' });
    }
    r.drawText(`WAVE ${this.wave}`, W/2, 30, { size: 20, color: '#cc0066', style: 'bold' });
    r.drawText(`Score: ${this.score}`, W/2, 55, { size: 12, color: '#ffaa44' });

    // Combo display
    if (this.currentCombo > 1) {
      const col = this.currentCombo >= 10 ? '#ff4400' : this.currentCombo >= 5 ? '#ffcc00' : '#44aaff';
      const rank = this.currentCombo >= 10 ? 'LEGENDARY' : this.currentCombo >= 5 ? 'SUPER' : 'GREAT';
      r.drawText(`${this.currentCombo} HIT ${rank}`, W * 0.2, H * 0.3, { size: 22, color: col, style: 'bold italic' });
    }
  }

  _drawPowerupSelection(r: any) {
    const W = r.W, H = r.H;
    r.drawRect(0,0,W,H,'rgba(0,0,0,0.8)');
    r.drawText('CHOOSE A POWER-UP', W/2, H*0.25, { size: 24, color: '#ffcc00', style: 'bold' });
    this.pendingPowerups.forEach((p, i) => {
      const bx = W/2 - 100, by = H*0.4 + i*70;
      r.drawRoundRect(bx, by, 200, 60, 8, '#1a1a1a', '#ffaa00', 0.9);
      r.drawText(`${p.icon} ${p.name}`, W/2, by + 20, { size: 14, color: '#fff', style: 'bold' });
      r.drawText(p.desc, W/2, by + 42, { size: 10, color: '#aaa' });
    });
  }
}
