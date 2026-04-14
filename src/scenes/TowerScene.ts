// ── Tower Scene — Rogue-like "Tower of Trials" ─────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import AI from '../fighter/AI.js';
import TouchControls from '../ui/TouchControls.js';
import Weather from '../core/Weather.js';
import { loadSave, writeSave, addGems } from '../core/Save.js';
import { getSkinById } from '../data/Skins.js';
import { getSkillBonuses } from '../data/Skills.js';
import { getEquipmentStats } from '../data/Equipment.js';
import { CHAPTERS } from '../data/Enemies.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';

const CURSED_BUFFS = [
  { id: 'glass', name: 'Glass Cannon', desc: '+80% Attack, -50% Max HP', icon: '💎' },
  { id: 'vampire', name: 'Vampiric Hunger', desc: '15% Lifesteal, bleed -1% HP/sec', icon: '🧛' },
  { id: 'titan', name: 'Titan Armor', desc: '+100% Defense, -40% Speed', icon: '🛡️' },
  { id: 'berserk', name: 'Berserker Soul', desc: 'DMG increases as HP drops', icon: '💢' },
  { id: 'speedster', name: 'Light Speed', desc: '+50% Speed, -30% Attack', icon: '⚡' },
];

export default class TowerScene {
  game: any;
  floor: number;
  score: number;
  totalTime: number;
  currentCombo: number;
  particles: any[];
  impactWaves: any[];
  floatingText: any[];
  screenShake: { intensity: number };
  impactFrameAlpha: number;
  aberrationIntensity: number;
  currentBackground: string;
  controls: TouchControls;
  weather: Weather;
  state: 'intro' | 'fight' | 'curse' | 'break' | 'result';
  timer: number;
  player!: Fighter;
  enemy!: Fighter;
  ai!: AI;
  activeCurses: string[] = [];

  constructor(game: any) {
    this.game = game;
    this.floor = 0;
    this.score = 0;
    this.totalTime = 0;
    this.currentCombo = 0;
    this.particles = [];
    this.impactWaves = [];
    this.floatingText = [];
    this.screenShake = { intensity: 0 };
    this.impactFrameAlpha = 0;
    this.aberrationIntensity = 0;
    this.currentBackground = 'throne';
    this.controls = new TouchControls(game);
    this.weather = new Weather(game.renderer);
    this.weather.setWeather(this.currentBackground);
    this.state = 'intro';
    this.timer = 0;

    this._setupPlayer();
    this._nextFloor();
  }

  _setupPlayer() {
    const save = loadSave();
    const skin = getSkinById(save.selectedSkin || 'ronin');
    const skillBonuses = getSkillBonuses(save.skills);
    const equipStats = getEquipmentStats(save.equipped);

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
      skillEvolutions: save.skillEvolutions as any,
      skillBonuses: skillBonuses,
      elements: equipStats.elements,
      traits: equipStats.traits,
      pet: equipStats.pet,
    });
    this.player.onSound(s => this.game.audio.play(s));
    this.controls.setSpecials(this.player.specials);
  }

  _nextFloor() {
    this.floor++;
    const isBossFloor = this.floor % 5 === 0;
    const enemyData = (isBossFloor ? this._pickBoss() : this._pickEnemy()) as any;

    const f = this.floor;
    const hpMult = 1.0 + Math.pow(f, 1.2) * 0.15;
    const atkMult = 1.0 + Math.pow(f, 1.1) * 0.1;

    this.enemy = new Fighter({
      name: enemyData.name, x: 120, facing: -1,
      maxHp: Math.floor(enemyData.maxHp * hpMult),
      attack: Math.floor(enemyData.attack * atkMult),
      defense: Math.floor(enemyData.defense * (1 + f * 0.05)),
      speed: Math.min(280, enemyData.speed + f * 2),
      weaponType: enemyData.weaponType, weapon: enemyData.weapon, color: enemyData.color,
      specials: enemyData.specials || []
    });
    this.enemy.onSound(s => this.game.audio.play(s));
    this.ai = new AI(this.enemy, Math.min(0.98, 0.5 + f * 0.04), isBossFloor ? 'boss' : 'balanced');
  }

  _pickEnemy() {
    const chapter = CHAPTERS[Math.min(Math.floor(this.floor/4), CHAPTERS.length-1)];
    const stages = chapter.stages.filter(s => !s.isBoss);
    return stages[Math.floor(Math.random()*stages.length)].enemy;
  }

  _pickBoss() {
    const chapter = CHAPTERS[Math.min(Math.floor(this.floor/5), CHAPTERS.length-1)];
    return chapter.stages.find(s => s.isBoss)!.enemy;
  }

  update(dt: number) {
    const r = this.game.renderer;
    const input = this.game.input;

    this.timer += dt;
    this.weather.update(dt, [this.player, this.enemy]);
    this._updateFX(dt);

    if (input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu'); return;
    }

    switch (this.state) {
      case 'intro': if (this.timer > 2000) { this.state = 'fight'; this.timer = 0; } break;
      case 'fight': this._updateFight(dt, input); break;
      case 'curse': this._updateCurseSelection(input); break;
      case 'break': if (this.timer > 1500) { this._nextFloor(); this.state = 'fight'; this.timer = 0; } break;
      case 'result': if (this.timer > 2000 && input.getTapInRegion(0,0,r.W,r.H)) this.game.changeScene('menu'); break;
    }
    this._draw(r);
  }

  _updateFight(dt: number, input: Input) {
    this.totalTime += dt;
    this._handleInput(dt, input);
    this.player.update(dt);
    this.enemy.update(dt);
    this.ai.update(dt, this.player);

    // Apply Curses
    if (this.activeCurses.includes('vampire')) {
        this.player._health.hp -= this.player._health.maxHp * 0.01 * (dt/1000);
    }
    if (this.activeCurses.includes('berserk')) {
        const hpPct = this.player._health.hp / this.player._health.maxHp;
        this.player._combat.attack = this.player._combat.attack * (1 + (1 - hpPct));
    }

    this._checkHits();

    if (this.enemy.hp <= 0) {
      this.score += 500 * this.floor;
      if (this.floor % 5 === 0) {
          this.state = 'curse';
          addGems(2);
      } else {
          this.state = 'break';
      }
      this.timer = 0;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.15);
    } else if (this.player.hp <= 0) {
      this.state = 'result';
      this.timer = 0;
    }
  }

  _updateCurseSelection(input: Input) {
    const r = this.game.renderer;
    const W = r.W, H = r.H;
    const pool = [...CURSED_BUFFS];
    for (let i = 0; i < 3; i++) {
        const bx = W/2 - 100, by = H*0.4 + i*75;
        if (input.getTapInRegion(bx, by, 200, 60)) {
            const curse = pool[i];
            this._applyCurse(curse.id);
            this.state = 'break'; this.timer = 0;
            this.game.audio.play('victory');
            break;
        }
    }
  }

  _applyCurse(id: string) {
    this.activeCurses.push(id);
    switch(id) {
        case 'glass': this.player._combat.attack *= 1.8; this.player._health.maxHp *= 0.5; this.player._health.hp = Math.min(this.player.hp, this.player.maxHp); break;
        case 'titan': this.player._combat.defense *= 2.0; this.player._combat.speed *= 0.6; break;
        case 'speedster': this.player._combat.speed *= 1.5; this.player._combat.attack *= 0.7; break;
    }
  }

  _handleInput(dt: number, input: Input) {
    const p = this.player;
    const canAct = p.canAct();
    if (canAct) {
      if (input.isButtonJustPressed('jump') || input.isKeyJustPressed('ArrowUp')) p.jump();
      if (input.isButtonJustPressed('light')) p.attackLight();
      if (input.isButtonJustPressed('heavy')) p.attackHeavy();
      if (input.isButtonJustPressed('special1')) p.useSpecial(0);
    }
    let move = 0;
    if (input.isKeyDown('ArrowLeft')) move = -1;
    if (input.isKeyDown('ArrowRight')) move = 1;
    if (move !== 0) {
        if (move === p.facing) p.moveForward(dt);
        else p.moveBackward(dt);
    } else p.stopMoving();
  }

  _checkHits() {
    [this.player, this.enemy].forEach(f => {
      if (f.activeHit && !f.hitThisSwing) {
        const target = f === this.player ? this.enemy : this.player;
        const hb = f.activeHit.hitbox;
        if (Math.abs(f.x + hb.x*f.facing - target.x) < hb.w && Math.abs(hb.y + f.airY - target.airY) < hb.h + 20) {
          const dmg = target.takeDamage(f.activeHit.damage, f.activeHit.kb, f.activeHit.hitstun, f.activeHit.isCrit, f);
          f.hitThisSwing = true;
          if (f === this.player && this.activeCurses.includes('vampire')) {
              this.player.hp = Math.min(this.player.maxHp, this.player.hp + dmg * 0.15);
          }
          if (f.activeHit.isCrit) this.game.renderer.drawInvertedFrame(50);
        }
      }
    });
  }

  _updateFX(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].life -= dt; if (this.particles[i].life <= 0) this.particles.splice(i, 1);
    }
    this.screenShake.intensity *= 0.9;
    this.impactFrameAlpha *= 0.7;
    this.aberrationIntensity *= 0.8;
  }

  _draw(r: Renderer) {
    const W = r.W, H = r.H;
    r.drawFightBackground(this.currentBackground, this.totalTime);
    r.drawSkeleton(this.player.skeleton, r.W/2 + this.player.x*r.scale, r.groundY + this.player.airY*r.scale, this.player.facing, (this.player as any).color);
    r.drawSkeleton(this.enemy.skeleton, r.W/2 + this.enemy.x*r.scale, r.groundY + this.enemy.airY*r.scale, this.enemy.facing, (this.enemy as any).color);
    
    this.weather.draw();
    this.controls.draw(r);

    // HUD
    r.drawRect(20, 20, 200, 10, '#333'); r.drawRect(20, 20, 200 * (this.player.hp/this.player.maxHp), 10, '#ff4400');
    r.drawText(`FLOOR ${this.floor}`, W/2, 30, { size: 20, color: '#ffcc00', style: 'bold' });

    if (this.state === 'curse') {
        r.drawRect(0,0,W,H,'rgba(0,0,0,0.8)');
        r.drawText('CHOOSE YOUR CURSE', W/2, H*0.3, { size: 24, color: '#ff4400', style: 'bold' });
        CURSED_BUFFS.slice(0,3).forEach((c, i) => {
            const bx = W/2 - 100, by = H*0.4 + i*75;
            r.drawRoundRect(bx, by, 200, 65, 8, '#1a0a0a', '#ff4400', 0.9);
            r.drawText(c.name, W/2, by + 20, { size: 14, color: '#fff', style: 'bold' });
            r.drawText(c.desc, W/2, by + 45, { size: 10, color: '#aaa' });
        });
    }

    if (this.state === 'result') {
        r.drawRect(0,0,W,H,'rgba(0,0,0,0.9)');
        r.drawText('TOWER FAILED', W/2, H*0.4, { size: 30, color: '#ff0000', style: 'bold' });
        r.drawText(`Highest Floor: ${this.floor}`, W/2, H*0.55, { size: 20, color: '#fff' });
    }
  }
}
