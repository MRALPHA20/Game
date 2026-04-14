// ── Roguelike Scene — Endless Mode with Randomized Buffs ─────────────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import AI from '../fighter/AI.js';
import TouchControls from '../ui/TouchControls.js';
import Weather from '../core/Weather.js';
import { loadSave, writeSave, addGems } from '../core/Save.js';
import { missions } from '../core/Missions.js';
import { getSkinById } from '../data/Skins.js';
import { getSkillBonuses } from '../data/Skills.js';
import { getEquipmentStats } from '../data/Equipment.js';
import { CHAPTERS } from '../data/Enemies.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';

const BACKGROUNDS = ['dojo', 'forest', 'temple', 'volcano', 'throne', 'cemetery', 'nightCity', 'snowMountain'];

const ROGUE_BUFFS = [
  { id: 'fire_touch', name: 'Fire Touch', desc: 'Attacks deal 10% burning damage', icon: '🔥', type: 'combat' },
  { id: 'vampire', name: 'Vampirism', desc: 'Heal 10% of damage dealt', icon: '🦇', type: 'combat' },
  { id: 'wind_step', name: 'Wind Step', desc: '+20% Speed & Dodge Dist', icon: '💨', type: 'combat' },
  { id: 'titan', name: 'Titan Form', desc: '+50% HP but -10% Speed', icon: '🗿', type: 'stat' },
  { id: 'chi_flow', name: 'Chi Flow', desc: '+100% Energy Regen', icon: '🌀', type: 'stat' },
  { id: 'glass_cannon', name: 'Glass Cannon', desc: '+50% Attack, -30% Defense', icon: '💎', type: 'stat' },
  { id: 'double_jump', name: 'Triple Jump', desc: 'Gain an extra air jump', icon: '👟', type: 'ability' },
  { id: 'critical_eye', name: 'Eagle Eye', desc: '+25% Crit Chance', icon: '👁️', type: 'stat' },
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
  state: 'intro' | 'fight' | 'draft' | 'floor_end' | 'game_over' = 'intro';
  timer: number = 0;
  hitFreeze: number = 0;
  
  // Run Data
  activeBuffs: string[] = [];
  player!: Fighter;
  enemy!: Fighter;
  ai!: AI;
  draftOptions: any[] = [];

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
    const skin = getSkinById(save.selectedSkin || 'ronin') as any;
    const skillBonuses = getSkillBonuses(save.skills);
    const equipStats = getEquipmentStats(save.equipped) as any;

    this.player = new Fighter({
      name: skin.name, isPlayer: true, facing: 1, x: -120,
      maxHp: skin.stats.maxHp + save.stats.vitality * 5 + equipStats.maxHp,
      maxEnergy: 100 + save.stats.chi * 2 + equipStats.energy,
      attack: skin.stats.attack + save.stats.strength * 1 + equipStats.attack,
      defense: skin.stats.defense + save.stats.vitality * 0.5 + equipStats.defense,
      speed: skin.stats.speed + save.stats.agility * 1.5 + equipStats.speed,
      critChance: skin.stats.critChance + skillBonuses.critChance,
      energyRegen: skin.stats.energyRegen + save.stats.chi * 0.3,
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
        this.currentBackground = BACKGROUNDS[Math.floor(this.floor/3) % BACKGROUNDS.length];
        this.weather.setWeather(this.currentBackground);
    }

    const isBoss = this.floor % 10 === 0;
    const chapter = CHAPTERS[Math.min(Math.floor(this.floor / 5), CHAPTERS.length - 1)];
    const enemyData = (isBoss ? (chapter.stages.find(s => s.isBoss)?.enemy) : chapter.stages[Math.floor(Math.random() * chapter.stages.length)].enemy) as any;

    // Exponential scaling for Roguelike
    const scale = 1 + (this.floor - 1) * 0.15;
    
    this.enemy = new Fighter({
      name: enemyData.name, x: 120, facing: -1,
      maxHp: Math.floor(enemyData.maxHp * scale * (isBoss ? 1.5 : 1)),
      attack: Math.floor(enemyData.attack * Math.sqrt(scale)),
      defense: Math.floor(enemyData.defense * (1 + (this.floor-1) * 0.05)),
      speed: Math.min(280, enemyData.speed + (this.floor-1) * 2),
      weaponType: enemyData.weaponType, weapon: enemyData.weapon, weaponGlow: enemyData.weaponGlow,
      color: enemyData.color, eyeColor: enemyData.eyeColor, bodyScale: enemyData.bodyScale || 1,
      specials: enemyData.specials || [],
    });
    
    this.ai = new AI(this.enemy, Math.min(0.98, 0.4 + this.floor * 0.03), isBoss ? 'boss' : 'balanced');
    this.state = 'intro';
    this.timer = 0;
  }

  update(dt: number) {
    const r = this.game.renderer;
    const input = this.game.input;

    this._updateFX(dt);

    if (this.hitFreeze > 0) { this.hitFreeze -= dt; dt *= 0.1; }
    this.timer += dt;
    this.totalTime += dt;

    switch (this.state) {
      case 'intro': if (this.timer > 1500) this.state = 'fight'; break;
      case 'fight': this._updateFight(dt, input); break;
      case 'draft': this._updateDraft(input); break;
      case 'floor_end': if (this.timer > 1000) this._startFloor(); break;
      case 'game_over': this._updateGameOver(input); break;
    }

    this._draw(r);
  }

  _updateFight(dt: number, input: any) {
    this._handleInput(dt, input);
    this.player.update(dt);
    this.enemy.update(dt);
    this.ai.update(dt, this.player);

    this._checkHits();

    if (this.enemy.hp <= 0) {
        this.kills++;
        this.score += this.floor * 50;
        this.state = 'draft';
        this._generateDraft();
        this.timer = 0;
    } else if (this.player.hp <= 0) {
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

  _updateDraft(input: any) {
    const W = this.game.renderer.W, H = this.game.renderer.H;
    this.draftOptions.forEach((opt, i) => {
        const bx = W/2 - 150, by = H*0.35 + i * 80;
        if (input.getTapInRegion(bx, by, 300, 70)) {
            this._applyBuff(opt);
            this.floor++;
            
            if (this.floor >= 10) missions.updateProgress('rogue_initiate', 10);
            if (this.floor >= 50) missions.updateProgress('rogue_hero', 50);

            this.state = 'floor_end';
            this.timer = 0;
            this.game.audio.play('victory');
        }
    });
  }

  _applyBuff(buff: any) {
    this.activeBuffs.push(buff.id);
    switch(buff.id) {
        case 'titan': this.player.maxHp *= 1.5; this.player.hp *= 1.5; this.player.speed *= 0.9; break;
        case 'wind_step': this.player.speed *= 1.2; break;
        case 'glass_cannon': this.player.attack *= 1.5; this.player.defense *= 0.7; break;
        case 'chi_flow': (this.player as any).energyRegen *= 2; break;
        case 'critical_eye': this.player.critChance += 0.25; break;
    }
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
                
                // Roguelike Buff Procs
                if (f === this.player) {
                    if (this.activeBuffs.includes('vampire')) this.player.hp = Math.min(this.player.maxHp, this.player.hp + dmg * 0.1);
                    if (this.activeBuffs.includes('fire_touch')) target.takeDamage(dmg * 0.1, 0, 0, false, f);
                }

                this.screenShake.intensity = 5;
                this._spawnParticles(this.game.renderer.W/2 + target.x * this.game.renderer.scale, this.game.renderer.groundY - 60, '#fff', 5);
            }
        }
    });
  }

  _updateFX(dt: number) {
    this.particles.forEach((p, i) => {
        p.x += p.vx * (dt/1000); p.y += p.vy * (dt/1000);
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
    });
    this.screenShake.intensity *= 0.9;
  }

  _spawnParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
        this.particles.push({ x, y, vx: (Math.random()-0.5)*200, vy: (Math.random()-0.5)*200, life: 500, maxLife: 500, color, size: 2, alpha: 1 });
    }
  }

  _updateGameOver(input: any) {
    if (this.timer > 2000 && (input.isKeyJustPressed('Space') || input.getTapInRegion(0,0,4000,4000))) {
        this.game.changeScene('menu');
    }
  }

  _draw(r: Renderer) {
    const W = r.W, H = r.H;
    r.drawFightBackground(this.currentBackground, this.totalTime);
    
    r.drawSkeleton(this.player.skeleton, W/2 + this.player.x*r.scale, r.groundY + this.player.airY*r.scale, this.player.facing, (this.player as any).color);
    if (this.state === 'fight') {
        r.drawSkeleton(this.enemy.skeleton, W/2 + this.enemy.x*r.scale, r.groundY + this.enemy.airY*r.scale, this.enemy.facing, (this.enemy as any).color);
    }

    r.drawParticles(this.particles);
    if (this.screenShake.intensity > 0.1) r.drawScreenShake(this.screenShake.intensity);

    this._drawHUD(r);

    if (this.state === 'draft') this._drawDraft(r);
    if (this.state === 'game_over') {
        r.drawRect(0,0,W,H,'rgba(0,0,0,0.8)');
        r.drawText('RUN ENDED', W/2, H*0.4, { size: 40, color: '#ff3333', style: 'bold' });
        r.drawText(`Floor reached: ${this.floor}`, W/2, H*0.55, { size: 20, color: '#fff' });
    }
  }

  _drawHUD(r: Renderer) {
    r.drawText(`FLOOR ${this.floor}`, r.W/2, 30, { size: 24, color: '#ffaa00', style: 'bold' });
    r.drawBar(20, 20, 200, 10, this.player.hp / this.player.maxHp, '#44ff44');
  }

  _drawDraft(r: Renderer) {
    r.drawRect(0,0,r.W,r.H, 'rgba(0,0,0,0.7)');
    r.drawText('CHOOSE YOUR BLESSING', r.W/2, r.H*0.2, { size: 24, color: '#00ffff', style: 'bold' });
    this.draftOptions.forEach((opt, i) => {
        const bx = r.W/2 - 150, by = r.H*0.35 + i * 80;
        r.drawRoundRect(bx, by, 300, 70, 10, '#111', '#00ffff', 0.9);
        r.drawText(`${opt.icon} ${opt.name}`, r.W/2, by + 25, { size: 16, color: '#fff', style: 'bold' });
        r.drawText(opt.desc, r.W/2, by + 50, { size: 12, color: '#888' });
    });
  }
}
