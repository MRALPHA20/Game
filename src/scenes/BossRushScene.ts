// ── Boss Rush Scene — Gauntlet Mode ─────────────────────────────

import Fighter from '../fighter/Fighter.js';
import AI from '../fighter/AI.js';
import TouchControls from '../ui/TouchControls.js';
import Weather from '../core/Weather.js';
import { loadSave } from '../core/Save.js';
import { getSkinById, applySkinStats } from '../data/Skins.js';
import { getSkillBonuses } from '../data/Skills.js';
import { getEquipmentStats } from '../data/Equipment.js';
import { CHAPTERS } from '../data/Enemies.js';
import Game from '../main.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';

const BOSS_LIST = [
  { chapter: 0, stage: 6 }, // Master Takeshi
  { chapter: 1, stage: 7 }, // Bandit King Ryu
  { chapter: 2, stage: 6 }, // General Nobunaga
  { chapter: 3, stage: 7 }, // High Priest Void
  { chapter: 4, stage: 6 }, // Pirate Lord Drake
];

// Home-arena elemental buffs: bosses fighting in their native weather get a
// themed element that stacks on their attacks via Fighter.takeDamage.
const WEATHER_ELEMENTS: Record<string, any> = {
  volcano:      { fire: 0.6 },       // burn DoT on hit
  snowMountain: { frost: 0.4 },      // freeze slow on hit
  nightCity:    { lightning: 0.4 },  // stun chance on hit
  cemetery:     { void: 0.3 },       // chance bonus true damage
  temple:       { light: 0.2 },      // flat +20% damage
  underwater:   { frost: 0.25 },
};

export default class BossRushScene {
  game: Game;
  bossIndex: number;
  totalTime: number;
  state: 'intro' | 'fight' | 'victory_lap' | 'complete' | 'failed';
  timer: number;
  impactFrameAlpha: number;
  aberrationIntensity: number;
  screenShake: { intensity: number };
  floatingText: any[];
  particles: any[];
  controls: TouchControls;
  weather: Weather;
  player!: Fighter;
  enemy!: Fighter;
  ai!: AI;
  currentBackground: string = '';

  constructor(game: Game) {
    this.game = game;
    this.bossIndex = 0;
    this.totalTime = 0;
    this.state = 'intro';
    this.timer = 0;
    
    this.impactFrameAlpha = 0;
    this.aberrationIntensity = 0;
    this.screenShake = { intensity: 0 };
    this.floatingText = [];
    this.particles = [];

    this.controls = new TouchControls(game);
    this.weather = new Weather(game.renderer);
    this._setupPlayer();
    this._nextBoss();
  }

  _setupPlayer() {
    const save = loadSave();
    const skin = getSkinById(save.selectedSkin || save.selectedCharacter || 'ronin');
    const skinStats = applySkinStats(skin);
    const skillBonuses = getSkillBonuses(save.skills);
    const equipStats = getEquipmentStats(save.equipped);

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
      skillEvolutions: save.skillEvolutions as any,
      skillBonuses: skillBonuses,
      elements: equipStats.elements,
      traits: equipStats.traits,
      pet: equipStats.pet,
    });
    this.player.onSound(s => this.game.audio.play(s));
    this.controls.setSpecials(this.player.specials);
  }

  _nextBoss() {
    const bData = BOSS_LIST[this.bossIndex];
    const chapter = CHAPTERS[bData.chapter];
    const enemyData = chapter.stages[bData.stage].enemy;

    this.currentBackground = chapter.background;
    const weatherElements = WEATHER_ELEMENTS[this.currentBackground] || {};

    this.enemy = new Fighter({
      name: enemyData.name, x: 120, facing: -1,
      maxHp: Math.floor(enemyData.maxHp! * 1.2), // Buff bosses for rush mode
      attack: enemyData.attack,
      defense: enemyData.defense,
      speed: enemyData.speed,
      weaponType: enemyData.weaponType, weapon: enemyData.weapon, weaponGlow: enemyData.weaponGlow,
      color: enemyData.color, eyeColor: enemyData.eyeColor, bodyScale: enemyData.bodyScale || 1,
      specials: enemyData.specials || [],
      elements: weatherElements,
    });
    this.enemy.onSound(s => this.game.audio.play(s));
    this.ai = new AI(this.enemy, 0.7 + this.bossIndex * 0.05, 'boss');
    this.weather.setWeather(this.currentBackground);

    // Surface the buff so the player knows why things hurt more.
    const elKey = Object.keys(weatherElements)[0];
    if (elKey) {
      this._spawnFloatingText(
        this.game.renderer.W / 2,
        this.game.renderer.H * 0.25,
        `BOSS INFUSED: ${elKey.toUpperCase()}`,
        '#ffaa44', 18);
    }
  }

  update(dt: number) {
    const r = this.game.renderer;
    const input = this.game.input;

    this.timer += dt;
    this.weather.update(dt, [this.player, this.enemy]);
    this._updateEffects(dt);

    if (input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu'); return;
    }

    switch (this.state) {
      case 'intro': 
        if (this.timer > 2000) { this.state = 'fight'; this.timer = 0; } 
        break;
      case 'fight': 
        this._updateFight(dt, input); 
        break;
      case 'victory_lap':
        if (this.timer > 2000) {
            this.bossIndex++;
            if (this.bossIndex >= BOSS_LIST.length) {
                this.state = 'complete';
                this.timer = 0;
            } else {
                this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.3); // Heal 30%
                this._nextBoss();
                this.state = 'intro';
                this.timer = 0;
            }
        }
        break;
      case 'complete':
      case 'failed':
        if (this.timer > 3000 && input.getTapInRegion(0,0,r.W,r.H)) {
            this.game.changeScene('menu');
        }
        break;
    }
    this._draw(r, input);
  }

  _updateEffects(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * (dt / 1000); p.y += p.vy * (dt / 1000);
      p.life -= dt; if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingText.length - 1; i >= 0; i--) {
        const ft = this.floatingText[i];
        ft.y -= 40 * (dt / 1000); ft.life -= dt;
        if (ft.life <= 0) this.floatingText.splice(i, 1);
    }
    this.screenShake.intensity *= 0.9;
    (this.screenShake as any).x = ((this.screenShake as any).x || 0) * 0.8;
    (this.screenShake as any).y = ((this.screenShake as any).y || 0) * 0.8;
    this.impactFrameAlpha *= 0.7;
    this.aberrationIntensity *= 0.8;
  }

  _updateFight(dt: number, input: Input) {
    this.totalTime += dt;
    this._handleInput(dt, input);
    this.player.update(dt);
    this.enemy.update(dt);
    this.ai.update(dt, this.player);

    const arenaHalf = 250;
    this.player.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.player.x));
    this.enemy.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.enemy.x));

    this._checkHits();

    if (this.enemy.hp <= 0) {
      this.state = 'victory_lap';
      this.timer = 0;
      this.game.audio.play('victory');
    } else if (this.player.hp <= 0) {
      this.state = 'failed';
      this.timer = 0;
    }
  }

  cleanup() {
    this.player?.destroy();
    this.enemy?.destroy();
  }

  _handleInput(dt: number, input: Input) {
    const p = this.player;
    const canAct = p.canAct();
    if (canAct) {
      if (input.consumeAction('jump')  || input.consumeBuffer('ArrowUp') || input.consumeBuffer('button_jump')) p.jump();
      if (input.consumeAction('light') || input.consumeBuffer('button_light')) p.attackLight();
      if (input.consumeAction('heavy') || input.consumeBuffer('button_heavy')) p.attackHeavy();
      if (input.consumeAction('kick')  || input.consumeBuffer('button_kick'))  p.attackKick();

      let move = 0;
      if (input.isActionDown('moveLeft')  || input.isKeyDown('ArrowLeft'))  move = -1;
      if (input.isActionDown('moveRight') || input.isKeyDown('ArrowRight')) move = 1;
      const touch = this.controls.getMovement();
      if (touch !== 0) move = touch;
      const spcDir: any = move === 0 ? 'neutral' : (move === p.facing ? 'forward' : 'backward');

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
      if (f.activeHit && !f.hitThisSwing) {
        const target = f === this.player ? this.enemy : this.player;
        const hb = f.activeHit.hitbox;
        const hitX = f.x + hb.x * f.facing;
        const hitY = hb.y + (f.airY || 0);
        if (Math.abs(hitX - target.x) < hb.w && Math.abs(hitY - (target.airY || 0)) < hb.h + 20) {
          const dmg = target.takeDamage(f.activeHit.damage, f.activeHit.kb, f.activeHit.hitstun, f.activeHit.isCrit, f);
          f.hitThisSwing = true;
          
          const screenX = this.game.renderer.W/2 + target.x*this.game.renderer.scale;
          const screenY = this.game.renderer.groundY + (target.airY || 0)*this.game.renderer.scale - 80*this.game.renderer.scale;

          if (target.justPerfectDodged) {
              target.justPerfectDodged = false;
              this.impactFrameAlpha = 0.3; // Witch time effect
              this.aberrationIntensity = 10;
              this._spawnFloatingText(screenX, screenY, 'PERFECT DODGE!', '#ff00ff');
              this.game.audio.play('dodge'); // Or a dedicated sound
          } else if (target.isBlocking && target.parryWindow > 0) {
              this._spawnFloatingText(screenX, screenY, 'PARRY!', '#00ffff');
          } else if (target.isBlocking) {
              this._spawnFloatingText(screenX, screenY, 'BLOCK', '#aaaaaa');
          } else if (dmg > 0) {
              const color = f.activeHit.isCrit ? '#ff0000' : (f === this.player ? '#fff' : '#ff4444');
              this._spawnFloatingText(screenX, screenY, Math.floor(dmg).toString() + (f.activeHit.isCrit ? '!' : ''), color);
              this.screenShake.intensity = Math.min(8, f.activeHit.kb * 0.5);
              (this.screenShake as any).x = f.facing;
              (this.screenShake as any).y = target.airborne ? -0.35 : -0.15;
              if (f.activeHit.isCounter || (target as any).lastHitMeta?.counterHit) {
                this._spawnFloatingText(screenX, screenY - 28, 'COUNTER!', '#00ddff');
                this.impactFrameAlpha = Math.max(this.impactFrameAlpha, 0.3);
                this.aberrationIntensity = Math.max(this.aberrationIntensity, 10);
              }
              if ((target as any).lastHitMeta?.wallBounce) this.game.audio.play('wallBounce');
          }
        }
      }
    });
  }

  _spawnFloatingText(x: number, y: number, text: string, color: string, size: number = 20) {
    this.floatingText.push({ x, y, text, color, size, life: 1000 });
  }

  _draw(r: Renderer, input: Input) {
    const W = r.W, H = r.H;
    const p = this.player as any;
    const e = this.enemy as any;
    r.drawFightBackground(this.currentBackground, this.totalTime);
    r.drawSkeleton(p.skeleton, p.getRenderX(r), p.getRenderY(r), p.facing, p.color, p.weaponGlow, p.bodyScale, p.features);
    if (p.pet) r.drawPet(p.getRenderX(r), p.getRenderY(r), p.facing, p.pet.color || '#fff', this.totalTime);
    if (this.state === 'fight' || this.state === 'intro' || this.state === 'victory_lap') {
        r.drawSkeleton(e.skeleton, e.getRenderX(r), e.getRenderY(r), e.facing, e.color, e.weaponGlow, e.bodyScale, e.features);
        if (e.pet) r.drawPet(e.getRenderX(r), e.getRenderY(r), e.facing, e.pet.color || '#fff', this.totalTime);
    }
    
    this.weather.draw();
    if (this.screenShake.intensity > 0.1) r.drawScreenShake(this.screenShake.intensity, (this.screenShake as any).x || 0, (this.screenShake as any).y || 0);

    this.floatingText.forEach(ft => r.drawText(ft.text, ft.x, ft.y, { size: ft.size, color: ft.color, alpha: ft.life/1000 }));
    this.controls.draw(r);

    // HUD — HP bar
    r.drawRect(20, 20, 200, 10, '#333');
    r.drawRect(20, 20, 200 * Math.max(0, this.player.hp / this.player.maxHp), 10, '#44ff44');
    // Energy bar
    const energyFrac = Math.max(0, Math.min(1, this.player.energy / this.player.maxEnergy));
    r.drawRect(20, 34, 200, 6, '#222');
    r.drawRect(20, 34, 200 * energyFrac, 6, '#4488ff');
    // Passive
    const passive = (this.player as any).passive;
    if (passive?.name) {
      r.drawText(`✦ ${passive.name}`, 20, 48, { size: 8, color: '#8888ff', align: 'left', font: 'monospace' });
    }
    r.drawText(`BOSS ${this.bossIndex + 1}/5: ${this.enemy.name}`, W/2, 30, { size: 18, color: '#ff4400', style: 'bold' });
    
    if (this.state === 'complete') {
        r.drawRect(0,0,W,H,'rgba(0,0,0,0.8)');
        r.drawText('GAUNTLET COMPLETE!', W/2, H*0.4, { size: 30, color: '#ffcc00', style: 'bold' });
        r.drawText(`Total Time: ${Math.floor(this.totalTime/1000)}s`, W/2, H*0.55, { size: 20, color: '#fff' });
    }
  }
}
