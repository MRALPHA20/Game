// ── Roguelike Scene — Endless Mode with Randomized Buffs ─────────────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import AI from '../fighter/AI.js';
import TouchControls from '../ui/TouchControls.js';
import Weather from '../core/Weather.js';
import { loadSave, writeSave, addGems } from '../core/Save.js';
import { missions } from '../core/Missions.js';
import { getSkinById, applySkinStats } from '../data/Skins.js';
import { getSkillBonuses } from '../data/Skills.js';
import { getEquipmentStats } from '../data/Equipment.js';
import { CHAPTERS } from '../data/Enemies.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';
import ads from '../core/Ads.js';

const BACKGROUNDS = ['dojo', 'forest', 'temple', 'volcano', 'throne', 'cemetery', 'nightCity', 'snowMountain'];

const ROGUE_BUFFS = [
  // Original 8
  { id: 'fire_touch',    name: 'Fire Touch',    desc: 'Attacks deal 10% burning damage',    icon: '🔥', type: 'combat' },
  { id: 'vampire',       name: 'Vampirism',     desc: 'Heal 10% of damage dealt',           icon: '🦇', type: 'combat' },
  { id: 'wind_step',     name: 'Wind Step',     desc: '+20% Speed & Dodge Dist',            icon: '💨', type: 'combat' },
  { id: 'titan',         name: 'Titan Form',    desc: '+50% HP but -10% Speed',             icon: '🗿', type: 'stat'   },
  { id: 'chi_flow',      name: 'Chi Flow',      desc: '+100% Energy Regen',                 icon: '🌀', type: 'stat'   },
  { id: 'glass_cannon',  name: 'Glass Cannon',  desc: '+50% Attack, -30% Defense',          icon: '💎', type: 'stat'   },
  { id: 'double_jump',   name: 'Triple Jump',   desc: 'Gain an extra air jump',             icon: '👟', type: 'ability'},
  { id: 'critical_eye',  name: 'Eagle Eye',     desc: '+25% Crit Chance',                   icon: '👁️', type: 'stat'   },
  // 12 New buffs
  { id: 'iron_skin',     name: 'Iron Skin',     desc: '+40% Defense',                       icon: '🛡', type: 'stat'   },
  { id: 'quick_hands',   name: 'Quick Hands',   desc: '+15% Attack Speed',                  icon: '🤚', type: 'stat'   },
  { id: 'executioner',   name: 'Executioner',   desc: '+50% damage vs enemies below 30% HP',icon: '💀', type: 'combat' },
  { id: 'berserker',     name: 'Berserker',     desc: 'Attack scales up as HP drops',       icon: '😤', type: 'combat' },
  { id: 'counter_master',name: 'Counter Master',desc: 'Parry damage increased 2×',          icon: '🔄', type: 'combat' },
  { id: 'second_wind',   name: 'Second Wind',   desc: 'Once per floor, survive at 1 HP',    icon: '💨', type: 'ability'},
  { id: 'dodge_strike',  name: 'Dodge Strike',  desc: 'After dodge, next hit +50% damage',  icon: '💫', type: 'combat' },
  { id: 'overclock',     name: 'Overclock',     desc: '+30% Speed, energy drains 2× faster',icon: '⚡', type: 'stat'   },
  { id: 'time_stop',     name: 'Time Warp',     desc: 'Perfect dodge freezes enemy 500ms',  icon: '⏳', type: 'ability'},
  { id: 'twin_strike',   name: 'Twin Strike',   desc: 'Light attacks hit twice',            icon: '✌', type: 'ability'},
  { id: 'momentum',      name: 'Momentum',      desc: '+5% damage per combo hit, max +50%', icon: '🌊', type: 'combat' },
  { id: 'lifeline',      name: 'Lifeline',      desc: 'Heal 5 HP after each kill',          icon: '❤', type: 'combat' },
];

export default class RoguelikeScene {
  game: any;
  floor: number = 1;
  kills: number = 0;
  score: number = 0;
  totalTime: number = 0;
  impactWaves: any[] = [];
  particles: any[] = [];
  screenShake = { intensity: 0 };
  screenFlash = { color: '#fff', alpha: 0 };
  impactFrameAlpha: number = 0;
  aberrationIntensity: number = 0;
  floatingText: any[] = [];
  currentBackground: string;
  controls: TouchControls;
  weather: Weather;
  state: 'intro' | 'fight' | 'draft' | 'merchant' | 'rest' | 'floor_end' | 'game_over' = 'intro';
  timer: number = 0;
  hitFreeze: number = 0;

  // Run Data
  activeBuffs: string[] = [];
  player!: Fighter;
  enemy!: Fighter;
  ai!: AI;
  draftOptions: any[] = [];
  merchantOptions: any[] = [];

  // Combo tracking for momentum buff
  currentCombo: number = 0;

  constructor(game: any) {
    this.game = game;
    this.currentBackground = BACKGROUNDS[0];
    this.controls = new TouchControls(game);
    this.weather = new Weather(game.renderer);
    this.weather.setWeather(this.currentBackground);

    this._setupPlayer();
    this._startFloor();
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

  _startFloor() {
    if (this.floor % 3 === 0) {
      this.currentBackground = BACKGROUNDS[Math.floor(this.floor / 3) % BACKGROUNDS.length];
      this.weather.setWeather(this.currentBackground);
    }

    const isBoss = this.floor % 10 === 0;
    const chapter = CHAPTERS[Math.min(Math.floor(this.floor / 5), CHAPTERS.length - 1)];
    const enemyData = (isBoss ? (chapter.stages.find((s: any) => s.isBoss)?.enemy) : chapter.stages[Math.floor(Math.random() * chapter.stages.length)].enemy) as any;

    // Exponential scaling for Roguelike
    const scale = 1 + (this.floor - 1) * 0.15;

    this.enemy = new Fighter({
      name: enemyData.name, x: 120, facing: -1,
      maxHp: Math.floor(enemyData.maxHp * scale * (isBoss ? 1.5 : 1)),
      attack: Math.floor(enemyData.attack * Math.sqrt(scale)),
      defense: Math.floor(enemyData.defense * (1 + (this.floor - 1) * 0.05)),
      speed: Math.min(280, enemyData.speed + (this.floor - 1) * 2),
      weaponType: enemyData.weaponType, weapon: enemyData.weapon, weaponGlow: enemyData.weaponGlow,
      color: enemyData.color, eyeColor: enemyData.eyeColor, bodyScale: enemyData.bodyScale || 1,
      specials: enemyData.specials || [],
    });

    this.ai = new AI(this.enemy, Math.min(0.98, 0.4 + this.floor * 0.03), isBoss ? 'boss' : 'balanced');

    // Reset per-floor flags
    (this.player as any)._secondWindAvailable = this.activeBuffs.includes('second_wind');
    this.currentCombo = 0;

    this.state = 'intro';
    this.timer = 0;
  }

  update(dt: number) {
    const r = this.game.renderer;
    const input = this.game.input;

    // Escape → menu from any state
    if (input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu');
      return;
    }

    this._updateFX(dt);

    if (this.hitFreeze > 0) { this.hitFreeze -= dt; dt *= 0.1; }
    this.timer += dt;
    this.totalTime += dt;

    switch (this.state) {
      case 'intro':     if (this.timer > 1500) this.state = 'fight'; break;
      case 'fight':     this._updateFight(dt, input); break;
      case 'draft':     this._updateDraft(input); break;
      case 'merchant':  this._updateMerchant(input); break;
      case 'rest':      this._updateRest(); break;
      case 'floor_end': if (this.timer > 1000) this._startFloor(); break;
      case 'game_over': this._updateGameOver(input); break;
    }

    this._draw(r);
  }

  _updateFight(dt: number, input: any) {
    this._handleInput(dt, input);
    this.player.update(dt);

    // Overclock buff: drain energy at 2× passive rate (costs specials faster)
    const drainMult = (this.player as any)._energyDrainMult || 1;
    if (drainMult > 1) {
      this.player.energy = Math.max(0, this.player.energy - dt * 0.015 * (drainMult - 1));
    }

    this.enemy.update(dt);
    this.ai.update(dt, this.player);

    // Berserker: attack scales up as HP drops
    if (this.activeBuffs.includes('berserker')) {
      const hpRatio = this.player.hp / this.player.maxHp;
      // Apply dynamically relative to base attack — store base attack once
      if ((this.player as any)._baseAttack === undefined) {
        (this.player as any)._baseAttack = this.player.attack;
      }
      this.player.attack = (this.player as any)._baseAttack * (1 + (1 - hpRatio) * 0.6);
    }

    this._checkHits();

    if (this.enemy.hp <= 0) {
      this.kills++;
      this.score += this.floor * 50;

      // Lifeline: heal 5 HP after kill
      if (this.activeBuffs.includes('lifeline')) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 5);
      }

      // Decide next state based on floor number
      this.floor++;

      if (this.floor >= 10) missions.updateProgress('rogue_initiate', 10);
      if (this.floor >= 50) missions.updateProgress('rogue_hero', 50);

      if (this.floor % 7 === 0) {
        // Merchant floor
        this._generateMerchant();
        this.state = 'merchant';
      } else if (this.floor % 5 === 0) {
        // Rest floor
        this.state = 'rest';
        // Heal 30% max HP immediately
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + Math.floor(this.player.maxHp * 0.3));
      } else {
        // Normal draft
        this._generateDraft();
        this.state = 'draft';
      }

      this.timer = 0;
      this.game.audio.play('victory');

    } else if (this.player.hp <= 0) {
      this._saveRogueStats();
      this.state = 'game_over';
      this.timer = 0;
    }
  }

  _generateDraft() {
    const pool = [...ROGUE_BUFFS];
    this.draftOptions = [];
    for (let i = 0; i < 3; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      this.draftOptions.push(pool.splice(idx, 1)[0]);
    }
  }

  _generateMerchant() {
    const pool = [...ROGUE_BUFFS];
    this.merchantOptions = [];
    const costs: Record<string, number> = { combat: 200, defense: 150, defensive: 150 };
    for (let i = 0; i < 3; i++) {
      const idx = Math.floor(Math.random() * pool.length);
      const opt = pool.splice(idx, 1)[0];
      this.merchantOptions.push({ ...opt, cost: costs[opt.type] || 100 });
    }
  }

  _updateDraft(input: any) {
    const W = this.game.renderer.W, H = this.game.renderer.H;
    this.draftOptions.forEach((opt, i) => {
      const bx = W / 2 - 150, by = H * 0.35 + i * 80;
      if (input.getTapInRegion(bx, by, 300, 70)) {
        this._applyBuff(opt);
        this.state = 'floor_end';
        this.timer = 0;
      }
    });
  }

  _updateMerchant(input: any) {
    const W = this.game.renderer.W, H = this.game.renderer.H;

    this.merchantOptions.forEach((opt, i) => {
      const COST = opt.cost || 100;
      const bx = W / 2 - 150, by = H * 0.35 + i * 90;
      if (input.getTapInRegion(bx, by, 300, 80)) {
        const save = loadSave() as any;
        if ((save.gold || 0) >= COST) {
          save.gold = (save.gold || 0) - COST;
          writeSave(save);
          this._applyBuff(opt);
          this.merchantOptions.splice(i, 1);
          // Remove purchased option from list — redraw next frame
        }
      }
    });

    // Skip button
    const skipX = W / 2 - 60, skipY = H * 0.82;
    if (input.getTapInRegion(skipX, skipY, 120, 40)) {
      this.state = 'floor_end';
      this.timer = 0;
    }
  }

  _updateRest() {
    // Auto-advance to next floor after 2 seconds
    if (this.timer > 2000) {
      this.state = 'floor_end';
      this.timer = 0;
    }
  }

  _applyBuff(buff: any) {
    this.activeBuffs.push(buff.id);
    switch (buff.id) {
      // Original buffs
      case 'titan':
        this.player.maxHp *= 1.5;
        this.player.hp *= 1.5;
        this.player.speed *= 0.9;
        break;
      case 'wind_step':
        this.player.speed *= 1.2;
        break;
      case 'glass_cannon':
        this.player.attack *= 1.5;
        this.player.defense *= 0.7;
        break;
      case 'chi_flow':
        (this.player as any).energyRegen *= 2;
        break;
      case 'critical_eye':
        this.player.critChance += 0.25;
        break;

      // New buffs
      case 'iron_skin':
        this.player.defense *= 1.4;
        break;
      case 'quick_hands':
        // +15% effective attack speed: boost attack damage and reduce hitbox startup
        // by raising crit chance (more crits = effectively faster TTK)
        this.player.attack *= 1.1;
        this.player.critChance = Math.min(0.9, this.player.critChance + 0.12);
        (this.player as any)._attackSpeedMult = ((this.player as any)._attackSpeedMult || 1) * 1.15;
        break;
      case 'executioner':
        // No immediate stat change — proc applied in _checkHits when enemy below 30% HP
        break;
      case 'berserker':
        // Applied per-frame in _updateFight via _baseAttack tracking
        (this.player as any)._baseAttack = this.player.attack;
        break;
      case 'counter_master':
        (this.player as any)._counterDamageMult = 2;
        break;
      case 'second_wind':
        (this.player as any)._secondWindAvailable = true;
        break;
      case 'dodge_strike':
        // No immediate stat — proc applied in _checkHits after dodge
        break;
      case 'overclock':
        this.player.speed *= 1.3;
        // Energy drains at 2× rate — wired in _updateFight after player.update()
        (this.player as any)._energyDrainMult = ((this.player as any)._energyDrainMult || 1) * 2;
        break;
      case 'time_stop':
        // Flag — apply freeze to enemy in _checkHits on perfectDodge
        break;
      case 'twin_strike':
        // Flag — proc applied in _checkHits
        break;
      case 'momentum':
        // No immediate stat — applied in _checkHits based on currentCombo
        break;
      case 'lifeline':
        // Heal 5 HP after kill — handled in _updateFight
        break;
    }
  }

  cleanup() {
    this.player?.destroy();
    this.enemy?.destroy();
  }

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
    } else this.player.stopMoving();
  }

  _checkHits() {
    [this.player, this.enemy].forEach(f => {
      if (f.activeHit && !(f as any).hitThisSwing) {
        const target = f === this.player ? this.enemy : this.player;
        const hb = f.activeHit.hitbox;
        const hitX = f.x + hb.x * f.facing;
        if (Math.abs(hitX - target.x) < hb.w) {
          let dmg = target.takeDamage(f.activeHit.damage, f.activeHit.kb, f.activeHit.hitstun, f.activeHit.isCrit, f);
          (f as any).hitThisSwing = true;

          // Roguelike Buff Procs (player attacking only)
          if (f === this.player) {

            // Vampire: heal 10% of damage dealt
            if (this.activeBuffs.includes('vampire')) {
              this.player.hp = Math.min(this.player.maxHp, this.player.hp + dmg * 0.1);
            }

            // Fire Touch: bonus burning tick
            if (this.activeBuffs.includes('fire_touch')) {
              target.takeDamage(dmg * 0.1, 0, 0, false, f);
            }

            // Executioner: +50% damage vs enemies below 30% HP
            if (this.activeBuffs.includes('executioner') && target.hp < target.maxHp * 0.3) {
              const bonus = Math.floor(dmg * 0.5);
              target.takeDamage(bonus, 0, 0, false, f);
            }

            // Dodge Strike: if player just dodged, +50% damage
            if (this.activeBuffs.includes('dodge_strike') && (this.player as any).isDodging) {
              const bonus = Math.floor(dmg * 0.5);
              target.takeDamage(bonus, 0, 0, false, f);
            }

            // Momentum: dmg * min(1.5, 1 + combo * 0.05)
            if (this.activeBuffs.includes('momentum') && this.currentCombo > 0) {
              const mult = Math.min(1.5, 1 + this.currentCombo * 0.05);
              const bonus = Math.floor(dmg * (mult - 1));
              if (bonus > 0) target.takeDamage(bonus, 0, 0, false, f);
            }
            this.currentCombo++;

            // Twin Strike: light attacks hit twice at 50% damage
            if (this.activeBuffs.includes('twin_strike') && f.activeHit.isLight) {
              target.takeDamage(Math.floor(f.activeHit.damage * 0.5), 0, 0, false, f);
            }

            // Time Stop: on perfect dodge, freeze enemy 500ms
            if (this.activeBuffs.includes('time_stop') && (this.player as any).justPerfectDodged) {
              if (typeof target.applyStatus === 'function') {
                target.applyStatus('freeze', 500);
              }
            }
          }

          // Second Wind: survive at 1 HP (applies to player being hit)
          if (f === this.enemy && this.activeBuffs.includes('second_wind') && (this.player as any)._secondWindAvailable) {
            if (this.player.hp <= 0) {
              this.player.hp = 1;
              (this.player as any)._secondWindAvailable = false;
            }
          }

          this.screenShake.intensity = Math.min(8, f.activeHit.kb * 0.5);
          (this.screenShake as any).x = f.facing;
          (this.screenShake as any).y = target.airborne ? -0.35 : -0.15;

          if ((f.activeHit.isCounter || (target as any).lastHitMeta?.counterHit) && dmg > 0) {
            this._spawnParticles(this.game.renderer.W / 2 + target.x * this.game.renderer.scale, this.game.renderer.groundY - 85, '#00ddff', 8);
          }
          if ((target as any).lastHitMeta?.wallBounce) this.game.audio.play('wallBounce');
          this._spawnParticles(this.game.renderer.W / 2 + target.x * this.game.renderer.scale, this.game.renderer.groundY - 60, '#fff', 5);
          // Haptic feedback
          if (f === this.player) this.game.input.vibrate(f.activeHit.isCrit ? 35 : 12);
          else this.game.input.vibrate(18);
        }
      }
    });
  }

  _updateFX(dt: number) {
    this.particles.forEach((p, i) => {
      p.x += p.vx * (dt / 1000);
      p.y += p.vy * (dt / 1000);
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    });
    // Fixed decay rate: 0.85 (was 0.9)
    this.screenShake.intensity *= 0.85;
    (this.screenShake as any).x = ((this.screenShake as any).x || 0) * 0.8;
    (this.screenShake as any).y = ((this.screenShake as any).y || 0) * 0.8;
  }

  _spawnParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      this.particles.push({ x, y, vx: (Math.random() - 0.5) * 200, vy: (Math.random() - 0.5) * 200, life: 500, maxLife: 500, color, size: 2, alpha: 1 });
    }
  }

  _saveRogueStats() {
    const save = loadSave() as any;
    if (!save.rogueStats) save.rogueStats = { bestFloor: 0, totalRuns: 0, lastRun: null };
    if (this.floor > save.rogueStats.bestFloor) save.rogueStats.bestFloor = this.floor;
    save.rogueStats.totalRuns++;
    save.rogueStats.lastRun = {
      floor: this.floor,
      kills: this.kills,
      buffs: [...this.activeBuffs],
      gold: Math.floor(this.score / 100),
    };
    writeSave(save);
  }

  _updateGameOver(input: any) {
    if (this.timer < 1200) return;
    const r = this.game.renderer;
    const W = r.W, H = r.H;

    // "Watch Ad to Continue" button — available once per run
    if (!(this as any)._adContinueUsed) {
      const adBtnW = 200, adBtnH = 36;
      const adBtnX = W / 2 - adBtnW / 2, adBtnY = H * 0.58;
      r.drawRoundRect(adBtnX, adBtnY, adBtnW, adBtnH, 6, '#1a1500', '#ffcc00', 0.95);
      r.drawText('▶ WATCH AD — CONTINUE', W / 2, adBtnY + 18, {
        size: 10, color: '#ffcc00', style: 'bold', font: 'monospace',
      });
      if (input.getTapInRegion(adBtnX, adBtnY, adBtnW, adBtnH)) {
        (this as any)._adContinueUsed = true;
        ads.showRewardAd().then((earned: boolean) => {
          if (earned) {
            // Revive with 50% HP
            this.player.hp = Math.floor(this.player.maxHp * 0.5);
            this._rebuildEnemy();
            this.state = 'fight';
            this.timer = 0;
          }
        });
        return;
      }
    }

    // Quit to menu
    const quitBtnW = 160, quitBtnH = 32;
    const quitX = W / 2 - quitBtnW / 2, quitY = H * 0.68;
    r.drawRoundRect(quitX, quitY, quitBtnW, quitBtnH, 5, '#1a0808', '#882222', 0.9);
    r.drawText('QUIT TO MENU', W / 2, quitY + 16, {
      size: 11, color: '#cc5555', style: 'bold', font: 'monospace',
    });
    if (input.isKeyJustPressed('Space') || input.getTapInRegion(quitX, quitY, quitBtnW, quitBtnH)) {
      this.game.changeScene('menu');
    }
  }

  _rebuildEnemy() {
    const chapter = CHAPTERS[Math.min(Math.floor((this.floor - 1) / 3), CHAPTERS.length - 1)];
    const stageData = chapter.stages[Math.floor(Math.random() * chapter.stages.length)] as any;
    const f = this.floor;
    const hpMult  = 1.0 + Math.pow(f, 1.15) * 0.12;
    const atkMult = 1.0 + Math.pow(f, 1.05) * 0.09;
    this.enemy = new Fighter({
      name: stageData.name || 'Shadow', x: 120, facing: -1,
      maxHp: Math.floor((stageData.maxHp || 120) * hpMult),
      attack: Math.floor((stageData.attack || 12) * atkMult),
      defense: Math.floor((stageData.defense || 4) * (1 + f * 0.04)),
      speed: Math.min(260, (stageData.speed || 130) + f * 2),
      weaponType: stageData.weaponType || 'sword',
      weapon: stageData.weapon || null,
      color: stageData.color || '#440000',
      specials: stageData.specials || [],
    });
    this.enemy.onSound((s: string) => this.game.audio.play(s));
    this.ai = new AI(this.enemy, Math.min(0.95, 0.4 + f * 0.04), 'balanced');
  }

  _draw(r: Renderer) {
    const W = r.W, H = r.H;
    r.drawFightBackground(this.currentBackground, this.totalTime);

    r.drawSkeleton(this.player.skeleton, W / 2 + this.player.x * r.scale, r.groundY + this.player.airY * r.scale, this.player.facing, (this.player as any).color);
    if (this.state === 'fight') {
      r.drawSkeleton(this.enemy.skeleton, W / 2 + this.enemy.x * r.scale, r.groundY + this.enemy.airY * r.scale, this.enemy.facing, (this.enemy as any).color);
    }

    r.drawParticles(this.particles);
    if (this.screenShake.intensity > 0.1) r.drawScreenShake(this.screenShake.intensity, (this.screenShake as any).x || 0, (this.screenShake as any).y || 0);

    this._drawHUD(r);

    if (this.state === 'draft')    this._drawDraft(r);
    if (this.state === 'merchant') this._drawMerchant(r);
    if (this.state === 'rest')     this._drawRest(r);
    if (this.state === 'game_over') this._drawGameOver(r);
  }

  _drawHUD(r: Renderer) {
    const W = r.W;
    r.drawText(`FLOOR ${this.floor}`, W / 2, 30, { size: 24, color: '#ffaa00', style: 'bold' });
    r.drawBar(20, 20, 200, 10, Math.max(0, this.player.hp / this.player.maxHp), '#44ff44');
    // Energy bar
    const energyFrac = Math.max(0, Math.min(1, this.player.energy / this.player.maxEnergy));
    r.drawBar(20, 34, 200, 6, energyFrac, '#4488ff');
    r.drawText(`${Math.ceil(this.player.hp)}/${this.player.maxHp}`, 121, 26, { size: 8, color: '#aaffaa', font: 'monospace' });

    // Combo display
    if (this.currentCombo > 1) {
      const col = this.currentCombo >= 10 ? '#ff4400' : this.currentCombo >= 5 ? '#ffcc00' : '#44aaff';
      const rank = this.currentCombo >= 10 ? 'LEGENDARY' : this.currentCombo >= 5 ? 'SUPER' : 'GREAT';
      r.drawText(`${this.currentCombo} HIT ${rank}`, W * 0.2, r.H * 0.3, { size: 22, color: col, style: 'bold italic' });
    }

    // Active buff icons — top-right, up to 6 visible, then "+N more"
    if (this.activeBuffs.length > 0) {
      const MAX_VISIBLE = 6;
      const visible = this.activeBuffs.slice(0, MAX_VISIBLE);
      const extra = this.activeBuffs.length - MAX_VISIBLE;
      visible.forEach((buffId, i) => {
        const buff = ROGUE_BUFFS.find(b => b.id === buffId);
        if (!buff) return;
        const bx = W - 30 - i * 28;
        r.drawText(buff.icon, bx, 20, { size: 16 });
      });
      if (extra > 0) {
        r.drawText(`+${extra}`, W - 30 - MAX_VISIBLE * 28, 20, { size: 12, color: '#aaa' });
      }
    }
  }

  _drawDraft(r: Renderer) {
    r.drawRect(0, 0, r.W, r.H, 'rgba(0,0,0,0.7)');
    r.drawText('CHOOSE YOUR BLESSING', r.W / 2, r.H * 0.2, { size: 24, color: '#00ffff', style: 'bold' });
    this.draftOptions.forEach((opt, i) => {
      const bx = r.W / 2 - 150, by = r.H * 0.35 + i * 80;
      r.drawRoundRect(bx, by, 300, 70, 10, '#111', '#00ffff', 0.9);
      r.drawText(`${opt.icon} ${opt.name}`, r.W / 2, by + 25, { size: 16, color: '#fff', style: 'bold' });
      r.drawText(opt.desc, r.W / 2, by + 50, { size: 12, color: '#888' });
    });
  }

  _drawMerchant(r: Renderer) {
    const W = r.W, H = r.H;
    const save = loadSave() as any;
    const gold = save.gold || 0;

    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.8)');
    r.drawText('🏪 MERCHANT', W / 2, H * 0.15, { size: 28, color: '#ffd700', style: 'bold' });
    r.drawText(`Gold: ${gold}`, W / 2, H * 0.23, { size: 18, color: '#ffd700' });

    this.merchantOptions.forEach((opt, i) => {
      const bx = W / 2 - 150, by = H * 0.32 + i * 90;
      const canAfford = gold >= (opt.cost || 100);
      const borderColor = canAfford ? '#ffd700' : '#555';
      r.drawRoundRect(bx, by, 300, 80, 10, '#1a1a00', borderColor, 0.9);
      r.drawText(`${opt.icon} ${opt.name}`, W / 2, by + 22, { size: 16, color: canAfford ? '#fff' : '#555', style: 'bold' });
      r.drawText(opt.desc, W / 2, by + 44, { size: 11, color: '#888' });
      r.drawText(`${opt.cost || 100} Gold`, W / 2, by + 62, { size: 12, color: canAfford ? '#ffd700' : '#555' });
    });

    // Skip button
    const skipX = W / 2 - 60, skipY = H * 0.82;
    r.drawRoundRect(skipX, skipY, 120, 40, 8, '#222', '#888', 0.9);
    r.drawText('SKIP', W / 2, skipY + 20, { size: 14, color: '#aaa' });
  }

  _drawRest(r: Renderer) {
    const W = r.W, H = r.H;
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.75)');
    r.drawText('REST SITE', W / 2, H * 0.38, { size: 32, color: '#44ff44', style: 'bold' });
    r.drawText('HP Restored', W / 2, H * 0.50, { size: 20, color: '#88ff88' });
    r.drawText('+30% Max HP', W / 2, H * 0.58, { size: 16, color: '#aaffaa' });
    // Progress bar countdown (2 seconds)
    const pct = Math.min(1, this.timer / 2000);
    r.drawBar(W / 2 - 100, H * 0.68, 200, 8, pct, '#44ff44');
  }

  _drawGameOver(r: Renderer) {
    const W = r.W, H = r.H;
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.85)');
    r.drawText('RUN ENDED', W / 2, H * 0.15, { size: 40, color: '#ff3333', style: 'bold' });

    // Run journal
    r.drawText(`Floor Reached: ${this.floor}`, W / 2, H * 0.28, { size: 22, color: '#ffaa00' });
    r.drawText(`Kills: ${this.kills}`, W / 2, H * 0.36, { size: 18, color: '#fff' });
    r.drawText(`Score: ${this.score}`, W / 2, H * 0.43, { size: 18, color: '#fff' });

    // Buffs taken
    r.drawText('Buffs Taken:', W / 2, H * 0.52, { size: 14, color: '#aaa' });
    if (this.activeBuffs.length === 0) {
      r.drawText('None', W / 2, H * 0.58, { size: 13, color: '#555' });
    } else {
      const rows = Math.ceil(this.activeBuffs.length / 4);
      this.activeBuffs.forEach((buffId, i) => {
        const buff = ROGUE_BUFFS.find(b => b.id === buffId);
        if (!buff) return;
        const col = i % 4;
        const row = Math.floor(i / 4);
        const bx = W / 2 - 140 + col * 72;
        const by = H * 0.58 + row * 32;
        r.drawText(`${buff.icon}`, bx, by, { size: 18 });
        r.drawText(buff.name, bx, by + 14, { size: 9, color: '#888' });
      });
      // Extra bottom margin accounting for buff rows
      const journalBottom = H * 0.58 + rows * 32 + 16;
      r.drawText('Tap / Space to return to menu', W / 2, Math.max(journalBottom, H * 0.85), { size: 14, color: '#666' });
      return;
    }

    r.drawText('Tap / Space to return to menu', W / 2, H * 0.88, { size: 14, color: '#666' });
  }
}
