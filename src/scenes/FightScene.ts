// ── Fight Scene — Core Combat ───────────────────────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import AI from '../fighter/AI.js';
import TouchControls from '../ui/TouchControls.js';
import Weather from '../core/Weather.js';
import { loadSave, writeSave } from '../core/Save.js';
import { t } from '../core/i18n.js';
import { getSkinById, applySkinStats } from '../data/Skins.js';
import { getSkillBonuses } from '../data/Skills.js';
import { getEquipmentStats } from '../data/Equipment.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';
import { missions } from '../core/Missions.js';

interface Game {
  renderer: Renderer;
  input: Input;
  audio: any;
  endFight: (won: boolean, chapter: any, stageIndex: number, results: any) => void;
}

export default class FightScene {
  game: Game;
  chapter: any;
  stageIndex: number;
  stageData: any;
  state: 'chapterIntro' | 'bossIntro' | 'intro' | 'fight' | 'roundEnd' | 'result';
  chapterIntroTimer: number;
  chapterIntroDuration: number;
  bossIntroTimer: number;
  bossIntroDuration: number;
  timer: number;
  roundTime: number;
  paused: boolean;
  currentCombo: number;
  maxCombo: number;
  totalDamageDealt: number;
  totalDamageTaken: number;
  roundNumber: number;
  impactWaves: any[];
  particles: any[];
  screenShake: { intensity: number };
  screenFlash: { color: string; alpha: number };
  hitFreeze: number;
  impactFrameAlpha: number;
  aberrationIntensity: number;
  heavyHeld: boolean;
  floatingText: any[];
  bossPhase2Triggered: boolean;
  finisher: {
    active: boolean;
    timer: number;
    duration: number;
    attacker: Fighter | null;
    defender: Fighter | null;
    zoom: number;
  };
  slashTrails: any[];
  decals: any[];
  objects: any[];
  parryFlashTimer: number;
  player: Fighter;
  enemy: Fighter;
  assist: Fighter | null;
  assistTimer: number;
  assistCooldown: number;
  ai: AI;
  controls: TouchControls;
  weather: Weather;
  _resultCache: any;

  constructor(game: Game, chapter: any, stageIndex: number) {
    this.game = game;
    this.chapter = chapter;
    this.stageIndex = stageIndex;
    this.stageData = chapter.stages[stageIndex];

    // Phase machine picks the richest intro the stage qualifies for:
    //   chapterIntro  – stage 0 of a chapter with prose lines
    //   bossIntro     – any stage flagged isBoss (plays a stinger banner)
    //   intro         – normal round intro ("ROUND 1" → "FIGHT!")
    const hasChapterIntro = stageIndex === 0 && Array.isArray(chapter.intro) && chapter.intro.length;
    this.state = hasChapterIntro ? 'chapterIntro'
               : (this.stageData.isBoss ? 'bossIntro' : 'intro');
    this.chapterIntroTimer = 0;
    this.chapterIntroDuration = 4500;
    this.bossIntroTimer = 0;
    this.bossIntroDuration = 3200;
    this.timer = 0;
    this.roundTime = 0;
    this.paused = false;

    this.currentCombo = 0;
    this.maxCombo = 0;
    this.totalDamageDealt = 0;
    this.totalDamageTaken = 0;
    this.roundNumber = 1;

    this.impactWaves = [];
    this.particles = [];
    this.screenShake = { intensity: 0 };
    this.screenFlash = { color: '#fff', alpha: 0 };
    this.hitFreeze = 0;

    this.impactFrameAlpha = 0;
    this.aberrationIntensity = 0;
    this.heavyHeld = false;
    this.floatingText = [];
    this.bossPhase2Triggered = false;

    // Cinematic KO finisher state — set the first frame the defender
    // reaches 0 HP, clears when the finisher animation finishes.
    this.finisher = {
      active: false,
      timer: 0,
      duration: 1400,
      attacker: null,
      defender: null,
      zoom: 1,
    };
    this.slashTrails = []; // weapon-tip trail segments for recent swings
    this.decals = [];      // ground impact stamps
    (this as any).ghosts = []; // motion after-images
    this.objects = [
        { x: -180, type: 'bamboo', hp: 1, broken: false },
        { x: 180, type: 'bamboo', hp: 1, broken: false },
        { x: -300, type: 'crate', hp: 1, broken: false },
        { x: 300, type: 'crate', hp: 1, broken: false }
    ];
    this.parryFlashTimer = 0;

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
      koFinisher: skin.koFinisher,
    });

    // Assist Character
    this.assist = null;
    this.assistTimer = 0;
    this.assistCooldown = 0;
    if (save.assistSkin) {
        const aSkin = getSkinById(save.assistSkin);
        this.assist = new Fighter({
            name: aSkin.name + ' (Assist)', x: -1000, facing: 1,
            maxHp: 100, attack: aSkin.stats.attack * 0.8, defense: 10, speed: 200,
            weaponType: aSkin.weaponType, weapon: aSkin.weapon, color: aSkin.color,
            bodyScale: aSkin.bodyScale * 0.9, specials: aSkin.specials
        });
        this.assist.onSound(s => this.game.audio.play(s));
    }

    const e = this.stageData.enemy;
    this.enemy = new Fighter({
      name: e.name, x: 120, facing: -1,
      maxHp: e.maxHp, attack: e.attack, defense: e.defense, speed: e.speed,
      weaponType: e.weaponType, weapon: e.weapon, weaponGlow: e.weaponGlow,
      color: e.color, eyeColor: e.eyeColor, bodyScale: e.bodyScale || 1,
      specials: e.specials || [],
    });

    this.ai = new AI(this.enemy, e.aiDifficulty, e.aiStyle);
    this.controls = new TouchControls(game as any);
    this.controls.setSpecials(this.player.specials);
    this.player.onSound(s => this.game.audio.play(s));
    this.enemy.onSound(s => this.game.audio.play(s));

    this.weather = new Weather(this.game.renderer);
    this.weather.setWeather(this.chapter.background || 'dojo');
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

    if (input.isKeyJustPressed('Escape') && this.state !== 'result') this.paused = !this.paused;
    if (this.paused) { this._drawPause(r, input); return; }

    switch (this.state) {
      case 'chapterIntro':
        this.chapterIntroTimer += dt;
        if (this.chapterIntroTimer >= this.chapterIntroDuration
            || input.isKeyJustPressed('Space')
            || input.isKeyJustPressed('Enter')
            || input.consumeTapInRegion(0, 0, r.W, r.H)) {
          this.state = this.stageData.isBoss ? 'bossIntro' : 'intro';
          this.timer = 0;
        }
        break;
      case 'bossIntro':
        this.bossIntroTimer += dt;
        if (this.bossIntroTimer >= this.bossIntroDuration
            || input.isKeyJustPressed('Space')
            || input.isKeyJustPressed('Enter')
            || input.consumeTapInRegion(0, 0, r.W, r.H)) {
          this.state = 'intro';
          this.timer = 0;
        }
        break;
      case 'intro': if (this.timer > 2000) { this.state = 'fight'; this.timer = 0; } break;
      case 'fight': this._updateFight(dt, input); break;
      case 'roundEnd': this._updateRoundEnd(dt); break;
      case 'result': this._updateResult(dt, input); break;
    }
    if (this.state === 'chapterIntro') {
      this._drawChapterIntro(r);
    } else if (this.state === 'bossIntro') {
      this._drawBossIntro(r);
    } else {
      this._draw(r, input);
    }
  }

  _drawBossIntro(r: any) {
    const W = r.W, H = r.H;
    // Live background with enemy in silhouette
    r.drawFightBackground(this.chapter.background || 'dojo', this.bossIntroTimer);
    this.enemy!.update(16); // idle breath
    r.drawSkeleton((this.enemy! as any).skeleton,
      this.enemy!.getRenderX(r), this.enemy!.getRenderY(r), this.enemy!.facing,
      '#000000', (this.enemy! as any).weaponGlow, ((this.enemy! as any).bodyScale || 1) * 1.15, (this.enemy! as any).features);

    // Red diagonal sliver bars sweeping across
    const t = this.bossIntroTimer / this.bossIntroDuration;
    const slide = Math.min(1, t * 2);
    r.drawRect(0, H * 0.35, W * slide, 8, 'rgba(200,0,30,0.55)');
    r.drawRect(W - W * slide, H * 0.62, W * slide, 8, 'rgba(200,0,30,0.55)');

    // Dark band behind name
    const bandY = H * 0.40;
    const bandAlpha = Math.min(1, t * 3) * Math.min(1, (1 - t) * 3);
    r.drawRect(0, bandY, W, H * 0.22, `rgba(0,0,0,${0.55 * bandAlpha})`);

    // "BOSS" stamp
    r.drawText('BOSS', W / 2, bandY + 18, {
      size: 16, color: '#ff3322', style: 'bold italic', alpha: bandAlpha,
      shadow: '#660000', shadowBlur: 10, font: 'monospace',
    });
    // Name
    r.drawText(this.enemy!.name.toUpperCase(), W / 2, bandY + 60, {
      size: 34, color: '#ffffff', style: 'bold', alpha: bandAlpha,
      shadow: '#ff3322', shadowBlur: 18, font: 'serif',
    });
    // Stage title if present
    if (this.stageData.name) {
      r.drawText('— ' + this.stageData.name + ' —', W / 2, bandY + 92, {
        size: 12, color: '#ffaa88', alpha: bandAlpha, font: 'serif', style: 'italic',
      });
    }

    // Skip hint
    r.drawText('Tap / Space', W / 2, H - 28, {
      size: 10, color: '#886644', alpha: 0.7, font: 'monospace',
    });
  }

  _drawChapterIntro(r: any) {
    const W = r.W, H = r.H;
    r.drawFightBackground(this.chapter.background || 'dojo', this.chapterIntroTimer);
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.82)');

    const t = this.chapterIntroTimer;
    const fadeIn = Math.min(1, t / 600);
    const fadeOut = Math.min(1, (this.chapterIntroDuration - t) / 600);
    const alpha = Math.min(fadeIn, fadeOut);

    // Chapter number + name
    r.drawText(`CHAPTER ${this.chapter.id + 1}`, W / 2, H * 0.32, {
      size: 16, color: '#ffaa33', alpha, font: 'monospace', style: 'bold',
      shadow: '#ff4400', shadowBlur: 10,
    });
    r.drawText(this.chapter.name.toUpperCase(), W / 2, H * 0.42, {
      size: 34, color: '#ffffff', alpha, font: 'serif', style: 'bold',
      shadow: '#ffaa33', shadowBlur: 18,
    });

    // Intro lines — staggered reveal
    const lines = this.chapter.intro;
    lines.forEach((line, i) => {
      const lineStart = 800 + i * 600;
      const localAlpha = Math.max(0, Math.min(1, (t - lineStart) / 400)) * alpha;
      r.drawText(line, W / 2, H * 0.55 + i * 22, {
        size: 14, color: '#ddcc99', alpha: localAlpha, font: 'serif', style: 'italic',
      });
    });

    // Decorative rule
    r.drawRect(W * 0.3, H * 0.48, W * 0.4, 1, `rgba(255,170,51,${alpha * 0.5})`);

    // Skip prompt
    r.drawText('Tap / Space to continue', W / 2, H * 0.87, {
      size: 10, color: '#886644', alpha: alpha * 0.7, font: 'monospace',
    });
  }

  _spawnParticles(x: any, y: any, color: any, count: any) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * 200;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: 1.5 + Math.random() * 2, color, alpha: 1, life: 400, maxLife: 400
      });
    }
  }

  _updateFight(dt: any, input: any) {
    this.roundTime += dt;

    // Cinematic KO finisher takes over the update loop: freeze input,
    // slow fighters down, drive the finisher timer, round ends after.
    if (this.finisher.active) {
      this.finisher.timer += dt;
      const slowDt = dt * 0.35;
      this.player!.update(slowDt);
      this.enemy!.update(slowDt);
      // Smooth zoom toward 1.15× then back to 1×
      const t = this.finisher.timer / this.finisher.duration;
      this.finisher.zoom = 1 + Math.sin(Math.min(1, t) * Math.PI) * 0.12;
      if (this.finisher.timer >= this.finisher.duration) {
        this._endRound();
      }
      return;
    }

    this._handleInput(dt, input);
    this.player!.update(dt);
    this.enemy!.update(dt);
    this.ai!.update(dt, this.player);

    // Boss Phase 2 Transition
    const isBoss = this.chapter.stages[this.stageIndex]?.isBoss;
    if (!this.bossPhase2Triggered && isBoss && this.enemy!.hp < this.enemy!.maxHp * 0.5) {
        this.bossPhase2Triggered = true;
        this.hitFreeze = 1500; // Long pause for drama
        this.screenFlash = { color: '#ff0000', alpha: 0.8 };
        this.aberrationIntensity = 20;
        this.game.audio.play('special');
        this.ai!.switchToStyle('berserker');
        this.ai!.setDifficulty(this.ai!.difficulty + 0.2);
        
        // Visual indicator
        const ex = this.game.renderer.W/2 + this.enemy!.x * this.game.renderer.scale;
        const ey = this.game.renderer.groundY - 100 * this.game.renderer.scale;
        this._spawnFloatingText(ex, ey, 'PHASE 2: ENRAGED', '#ff3300', 30);
        
        // Power up the boss
        (this.enemy! as any).weaponGlow = '#ff0000';
        this.enemy!.energy = this.enemy!.maxEnergy;
    }

    // Dynamic Motion Blur
    const maxVel = 800;
    const pVel = (this.player! as any)._pos;
    const eVel = (this.enemy! as any)._pos;
    const blurX = (Math.abs(pVel.velX) + Math.abs(eVel.velX)) / 2;
    const blurY = (Math.abs(pVel.velY) + Math.abs(eVel.velY)) / 2;
    if (blurX > 300 || blurY > 300) {
        this.game.renderer.applyMotionBlur(blurX / 15, blurY / 15);
    }

    if (this.assistTimer > 0) {
        this.assistTimer -= dt;
        this.assist?.update(dt);
        this._checkAssistHits();
    }
    if (this.assistCooldown > 0) this.assistCooldown -= dt;

    this._updatePets(dt);

    const arenaHalf = 250;
    this._checkWallBounce(this.player, arenaHalf);
    this._checkWallBounce(this.enemy, arenaHalf);
    this.player!.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.player!.x));
    this.enemy!.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.enemy!.x));

    this._checkHits();
    this._updateObjects(dt);

    // Decay trails, decals, parry flash
    this._decayFX(dt);

    // Directional shake decay — 0.85 per frame as per spec
    this.screenShake.intensity *= 0.85;
    (this.screenShake as any).x = ((this.screenShake as any).x || 0) * 0.85;
    (this.screenShake as any).y = ((this.screenShake as any).y || 0) * 0.85;
    if (Math.abs((this.screenShake as any).x) < 0.5) (this.screenShake as any).x = 0;
    if (Math.abs((this.screenShake as any).y) < 0.5) (this.screenShake as any).y = 0;
    this.screenFlash.alpha *= 0.92;
    this.impactFrameAlpha *= 0.7;
    this.aberrationIntensity *= 0.8;

    // Regular (non-finisher) KO path — if already dead without finisher,
    // end the round.
    if (!this.finisher.active && (this.player!.hp <= 0 || this.enemy!.hp <= 0)) {
      this._endRound();
    }
  }

  _decayFX(dt: any) {
    // Slash trails fade fast
    for (let i = this.slashTrails.length - 1; i >= 0; i--) {
      this.slashTrails[i].life -= dt;
      if (this.slashTrails[i].life <= 0) this.slashTrails.splice(i, 1);
    }
    // Ghosts (motion ghosts)
    for (let i = (this as any).ghosts.length - 1; i >= 0; i--) {
        (this as any).ghosts[i].life -= dt;
        if ((this as any).ghosts[i].life <= 0) (this as any).ghosts.splice(i, 1);
    }
    // Decals persist longer
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) this.decals.splice(i, 1);
    }
    if (this.parryFlashTimer > 0) this.parryFlashTimer -= dt;

    // Sample weapon tip for trail on active melee swings
    [this.player, this.enemy].forEach(f => {
      // 1. Slash Trail
      if (f!.activeHit && (f! as any).skeleton.activeHitbox) {
        const hb = f!.activeHit.hitbox;
        const tipX = this.game.renderer.W / 2 + (f!.x + (hb.x + hb.w * 0.5) * f!.facing) * this.game.renderer.scale;
        const tipY = this.game.renderer.groundY + (hb.y - hb.h * 0.3) * this.game.renderer.scale;
        this.slashTrails.push({
            x: tipX, y: tipY,
            color: (f! as any).weaponGlow || (f === this.player ? '#88ddff' : '#ff8844'),
            life: 180, maxLife: 180,
            width: 4,
        });
        if (this.slashTrails.length > 120) this.slashTrails.splice(0, this.slashTrails.length - 120);
      }

      // 2. Motion Ghost (After-image)
      // Only ghost when moving fast, dodging, or doing specials
      const speed = Math.sqrt((f! as any).velX * (f! as any).velX + (f! as any).velY * (f! as any).velY);
      const isGhosting = speed > 400 || f!.state === STATES.DODGE || f!.state === STATES.AIR_DASH || f!.state === STATES.SPECIAL;
      if (isGhosting && this.timer % 60 < dt) { // Only sample occasionally to avoid visual clutter
          (this as any).ghosts.push({
              x: f!.x, y: (f! as any).airY,
              facing: f!.facing,
              poseSnapshot: JSON.parse(JSON.stringify((f! as any).skeleton.skeleton.pose)),
              color: (f! as any).color,
              life: 350, maxLife: 350,
              bodyScale: (f! as any).bodyScale,
              features: (f! as any).features,
          });
          if ((this as any).ghosts.length > 30) (this as any).ghosts.shift();
      }
    });
  }

  _summonAssist() {
    if (!this.assist || this.assistCooldown > 0) return;
    this.assistTimer = 1500;
    this.assistCooldown = 12000;
    (this.assist! as any)._pos.x = this.player!.x - 40 * this.player!.facing;
    (this.assist! as any)._pos.airY = 0;
    (this.assist! as any)._pos.facing = this.player!.facing;
    this.assist!.useSpecial(0); // Assists use their first signature special
    this.game.audio.play('special');
    this._spawnParticles(this.game.renderer.W/2 + this.assist!.x * this.game.renderer.scale, this.game.renderer.groundY - 40, '#888', 15);
    this._spawnFloatingText(this.game.renderer.W/2 + this.assist!.x * this.game.renderer.scale, this.game.renderer.groundY - 100, 'SHADOW ASSIST!', '#88ccff', 20);
  }

  _checkAssistHits() {
    const f = this.assist!;
    if (!f || !(f as any).activeHit || (f as any)._combat.hitThisSwing) return;
    const target = this.enemy!;
    const hb = (f as any).activeHit.hitbox;
    const hitX = f.x + hb.x * (f as any)._pos.facing;
    const hitY = hb.y + ((f as any)._pos.airY || 0);
    const targetY = (target as any)._pos.airY || 0;

    if (Math.abs(hitX - target.x) < hb.w && Math.abs(hitY - targetY) < hb.h + 20) {
        const dmg = target.takeDamage((f as any).activeHit.damage, (f as any).activeHit.kb, (f as any).activeHit.hitstun, (f as any).activeHit.isCrit, f);
        (f as any)._combat.hitThisSwing = true;
        
        const screenX = this.game.renderer.W/2 + target.x*this.game.renderer.scale;
        const screenY = this.game.renderer.groundY + (target as any).airY*this.game.renderer.scale - 80*this.game.renderer.scale;

        if (dmg > 0) {
            this._spawnFloatingText(screenX, screenY, Math.floor(dmg).toString(), '#88ccff', 22);
            if ((target as any).lastReaction) this._spawnFloatingText(screenX, screenY - 30, (target as any).lastReaction, '#ffff00', 24);
        }
    }
  }

  _updatePets(dt: any) {
    [this.player, this.enemy].forEach(f => {
        const pet = (f! as any)._stats.pet;
        if (!pet?.ability) return;
        (f! as any).petTimer += dt;
        if ((f! as any).petTimer >= pet.ability.cooldown) {
            (f! as any).petTimer = 0;
            this._triggerPetAbility(f, pet);
        }
    });
  }

  _triggerPetAbility(f: any, pet: any) {
    const ability = pet.ability;
    const screenX = this.game.renderer.W/2 + f!.x * this.game.renderer.scale;
    const screenY = this.game.renderer.groundY - 60 * this.game.renderer.scale;

    if (ability.type === 'heal') {
        (f! as any)._health.hp = Math.min((f! as any)._health.maxHp, (f! as any)._health.hp + ability.value);
        this._spawnFloatingText(screenX, screenY, `+${ability.value} HP`, '#44ff44', 18);
        this._spawnParticles(screenX, screenY, '#44ff44', 8);
    } else if (ability.type === 'buff') {
        this._spawnFloatingText(screenX, screenY, 'PET BUFF!', '#ffff00', 18);
        this._spawnParticles(screenX, screenY, '#ffff00', 8);
        (f! as any)._combat.attack *= ability.value;
        setTimeout(() => { if ((f! as any)._combat) (f! as any)._combat.attack /= ability.value; }, 3000);
    } else if (ability.type === 'projectile') {
        const target = f === this.player ? this.enemy! : this.player!;
        this._spawnFloatingText(screenX, screenY, 'PET ATTACK!', '#ff4400', 18);
        target.takeDamage(ability.value, 5, 200, false, f);
        this._spawnParticles(this.game.renderer.W/2 + target.x * this.game.renderer.scale, this.game.renderer.groundY - 60 * this.game.renderer.scale, '#ff4400', 10);
    }
    this.game.audio.play('special');
  }

  _updateObjects(dt: any) {
    [this.player, this.enemy].forEach(f => {
      if (f!.state === STATES.KNOCKDOWN || Math.abs((f! as any)._pos.velX) > 400) {
        this.objects.forEach(obj => {
          if (!obj.broken && Math.abs(f!.x - obj.x) < 25) {
            obj.broken = true;
            this._spawnParticles(this.game.renderer.W/2 + obj.x * this.game.renderer.scale, this.game.renderer.groundY - 50, '#a52a2a', 12);
            this.game.audio.play('wallBounce');
            // Drop orb
            const isHp = Math.random() > 0.5;
            if (isHp) (f! as any)._health.hp = Math.min((f! as any)._health.maxHp, (f! as any)._health.hp + (f! as any)._health.maxHp * 0.05);
            else (f! as any)._energy.energy = Math.min((f! as any)._energy.maxEnergy, (f! as any)._energy.energy + 15);
            this._spawnFloatingText(this.game.renderer.W/2 + obj.x * this.game.renderer.scale, this.game.renderer.groundY - 80, isHp ? '+HP' : '+CHI', isHp ? '#44ff44' : '#4488ff', 16);
          }
        });
      }
    });
  }

  _drawObjects(r: any) {
    this.objects.forEach(obj => {
      if (obj.broken) return;
      const x = r.W / 2 + obj.x * r.scale;
      const y = r.groundY;
      if (obj.type === 'bamboo') {
          r.drawRect(x - 4, y - 80 * r.scale, 8, 80 * r.scale, '#2d5a27');
          r.drawRect(x - 5, y - 82 * r.scale, 10, 2, '#3d7a37');
      } else {
          r.drawRect(x - 15 * r.scale, y - 30 * r.scale, 30 * r.scale, 30 * r.scale, '#5c4033');
      }
    });
  }

  cleanup() {
    this.player?.destroy();
    this.enemy?.destroy();
    this.assist?.destroy();
  }

  _handleInput(dt: any, input: any) {
    if (this.player!.state === STATES.DEAD) return;
    const canAct = this.player!.canAct();

    // Touch minimal mode: read semantic actions from the right-side 3-button cluster.
    const minimalActions = (this.controls as any).readMinimalActions?.();

    if (canAct) {
      let move = 0;
      if (input.isActionDown('moveLeft')  || input.isKeyDown('ArrowLeft'))  move = -1;
      if (input.isActionDown('moveRight') || input.isKeyDown('ArrowRight')) move = 1;
      const touch = this.controls.getMovement();
      if (touch !== 0) move = touch;
      
      const spcDir: any = move === 0 ? 'neutral' : (move === this.player!.facing ? 'forward' : 'backward');

      if (input.consumeAction('jump') || input.consumeBuffer('ArrowUp') || input.consumeBuffer('button_jump') || minimalActions?.jump) {
        if (this.player!.airborne) {
          if (this.player!.x <= -240) this.player!.wallJump(1);
          else if (this.player!.x >= 240) this.player!.wallJump(-1);
          else this.player!.jump();
        } else this.player!.jump();
      }
      if (input.consumeAction('light') || input.consumeBuffer('button_light') || minimalActions?.light) this.player!.attackLight();
      if (input.consumeAction('kick')  || input.consumeBuffer('button_kick')  || minimalActions?.kick)  {
        if (spcDir === 'forward' && Math.abs(this.player!.x - this.enemy!.x) < 50 && !this.player!.airborne) this.player!.grabThrow(this.enemy!);
        else this.player!.attackKick();
      }

      if (input.consumeAction('special1') || input.consumeBuffer('button_special1') || minimalActions?.special1) this.player!.useSpecial(0, spcDir);
      if (input.consumeAction('special2') || input.consumeBuffer('button_special2') || minimalActions?.special2) this.player!.useSpecial(1, spcDir);
      if (input.consumeAction('special3') || input.consumeBuffer('button_special3') || minimalActions?.special3) this.player!.useSpecial(2, spcDir);
      if (input.consumeAction('assist') || minimalActions?.assist) this._summonAssist();
    }

    let move = 0;
    if (input.isActionDown('moveLeft')  || input.isKeyDown('ArrowLeft'))  move = -1;
    if (input.isActionDown('moveRight') || input.isKeyDown('ArrowRight')) move = 1;
    const touch = this.controls.getMovement();
    if (touch !== 0) move = touch;

    if (move !== 0) {
      if (move === this.player!.facing) this.player!.moveForward(dt);
      else this.player!.moveBackward(dt);
    } else this.player!.stopMoving();

    if (this.player!.airborne && (input.consumeAction('dodge') || this.controls.isDodging())) {
      this.player!.airDash(move !== 0 ? move : this.player!.facing);
    } else if (canAct && (input.consumeAction('dodge') || this.controls.isDodging())) {
      this.player!.dodge(move === -this.player!.facing ? 'back' : 'forward');
    }

    if (input.isActionDown('block') || this.controls.isBlocking()) this.player!.block();

    const heavyInput = input.isActionDown('heavy') || this.controls.isHeavyAttacking();
    if (heavyInput && !this.heavyHeld && canAct) {
      this.heavyHeld = true;
      this.player!.chargeAttack();
    } else if (!heavyInput && this.heavyHeld) {
      this.heavyHeld = false;
      this.player!.releaseCharge();
    }
  }

  _spawnFloatingText(x: any, y: any, text: any, color: any, size: any = 18) {
    this.floatingText.push({ x, y, text, color, size, life: 1000, maxLife: 1000 });
  }

  // ── Combo Threshold Events ─────────────────────────────────────────
  //  8 hits  → energy pulse (+15 energy, "+15 ⚡" text)
  // 15 hits  → 500ms haste (+15% speed, purple speed lines)
  // 25 hits  → screen flash + 50% bonus damage tick + "LEGENDARY COMBO!"
  _handleComboThreshold(combo: number, sx: number, sy: number) {
    const r = this.game.renderer;
    if (combo === 8) {
      const gained = 15;
      this.player.energy = Math.min(this.player.maxEnergy, this.player.energy + gained);
      this._spawnFloatingText(sx, sy - 50, `+${gained} ⚡`, '#88aaff', 20);
      this._spawnParticles(sx, sy, '#4466ff', 12);
      r.drawPointLight(sx, sy, 120, '#4466ff', 0.7);
    } else if (combo === 15) {
      // Haste: +15% speed for 500ms
      const origSpeed = this.player.speed;
      this.player.speed = origSpeed * 1.15;
      this._spawnFloatingText(sx, sy - 50, 'HASTE!', '#cc44ff', 22);
      this._spawnParticles(sx, sy, '#cc44ff', 16);
      setTimeout(() => { this.player.speed = origSpeed; }, 500);
    } else if (combo === 25) {
      // Legendary combo: flash + bonus damage tick
      this.screenFlash = { color: '#ffffff', alpha: 0.6 };
      this.aberrationIntensity = Math.max(this.aberrationIntensity, 15);
      this._spawnFloatingText(r.W / 2, r.H * 0.35, 'LEGENDARY COMBO!', '#ffcc00', 32);
      // 50% bonus damage tick
      const bonusDmg = this.player.attack * 0.5;
      this.enemy.takeDamage(bonusDmg, 0, 0, false, this.player);
      this._spawnParticles(sx, sy, '#ffcc00', 24);
      r.drawPointLight(sx, sy, 200, '#ffcc00', 0.9);
      this.game.audio.play('special');
    }
  }

  _checkHits() {
    [this.player, this.enemy].forEach(f => {
      if (f!.activeHit && !(f! as any).hitThisSwing) {
        const target = f === this.player ? this.enemy! : this.player!;
        const hb = f!.activeHit.hitbox;
        const hitX = f!.x + hb.x * f!.facing;
        const hitY = hb.y + (f!.airY || 0);
        const targetY = target.airY || 0;

        if (Math.abs(hitX - target.x) < hb.w && Math.abs(hitY - targetY) < hb.h + 20) {
          const hpBefore = target.hp;
          const dmg = target.takeDamage(f!.activeHit.damage, f!.activeHit.kb, f!.activeHit.hitstun, f!.activeHit.isCrit, f);
          (f! as any).hitThisSwing = true;

          const screenX = this.game.renderer.W/2 + target.x*this.game.renderer.scale;
          const screenY = this.game.renderer.groundY + target.airY*this.game.renderer.scale - 80*this.game.renderer.scale;

          // Killing-blow detection — landed a final blow on a living target.
          // This blocks the regular endRound check so the finisher animation
          // has time to play. Both player and AI get cinematic kills.
          if (hpBefore > 0 && target.hp <= 0 && !this.finisher.active) {
            this._triggerKOFinisher(f!, target, screenX, screenY);
          }

          if ((target as any).justPerfectDodged) {
              (target as any).justPerfectDodged = false;
              missions.recordPerfectDodge(1);
              this.hitFreeze = 500; // Witch time effect
              this.aberrationIntensity = 10;
              this._spawnFloatingText(screenX, screenY, 'PERFECT DODGE!', '#ff00ff', 24);
              this.game.audio.play('dodge'); // Or a dedicated sound
              this.game.renderer.drawPointLight(screenX, screenY, 150, '#ff00ff', 0.6);
          } else if (target.isBlocking && (target as any).parryWindow > 0) {
              this._spawnFloatingText(screenX, screenY, 'PARRY!', '#00ffff', 24);
              missions.recordParry(1);
              // Freeze-frame zoom for successful parries (handled by draw)
              this.parryFlashTimer = 240;
              this.hitFreeze = 180;
              this.impactFrameAlpha = 0.55;
              this.aberrationIntensity = 14;
              this._spawnParticles(screenX, screenY, '#00ffff', 16);
              (this.game.input as any).vibrate?.(25);
              this.game.renderer.drawPointLight(screenX, screenY, 200, '#00ffff', 0.8);
          } else if (target.isBlocking) {
              this._spawnFloatingText(screenX, screenY, 'BLOCK', '#aaaaaa', 16);
              this.game.renderer.drawPointLight(screenX, screenY, 80, '#ffffff', 0.3);
          } else if (dmg > 0) {
              const color = f!.activeHit.isCrit ? '#ff0000' : '#ffffff';
              const size = f!.activeHit.isCrit ? 26 : 20;
              this._spawnFloatingText(screenX, screenY, Math.floor(dmg).toString() + (f!.activeHit.isCrit ? '!' : ''), color, size);

              if (f === this.player && target.hp <= 0 && hpBefore > 0) {
                  missions.recordKill(1);
              }

              if (f === this.player && this.currentCombo >= 20) {
                  missions.recordCombo(this.currentCombo);
              }

              if ((target as any).lastReaction) {
                  this._spawnFloatingText(screenX, screenY - 30, (target as any).lastReaction, '#ffff00', 24);
                  this.game.audio.play('special');
              }

              this._spawnParticles(screenX, screenY, f === this.player ? '#ff4400' : '#ffffff', 10);
              this.game.renderer.drawPointLight(screenX, screenY, f!.activeHit.isCrit ? 180 : 100, color, 0.5);

              // ── Directional Screen Shake ───────────────────────────────
              // Direction derived from attacker facing (x) + whether target is
              // airborne (y). Magnitudes: light (2,1), heavy (4,2), high (6,4), max (10,6)
              const moveName: string = (f!.activeHit as any).moveName || '';
              const isSpecialMove = f!.activeHit.isUltimate || f!.activeHit.isCounterBurst ||
                                    moveName === 'counterBurst' || moveName === 'wallBounce';
              const isHeavyHit = f!.activeHit.kb >= 8;
              let shakeX: number, shakeY: number;
              if (f!.activeHit.isUltimate) { shakeX = 10; shakeY = 6; }
              else if (f!.activeHit.isCounterBurst || isSpecialMove) { shakeX = 6; shakeY = 4; }
              else if (isHeavyHit) { shakeX = 4; shakeY = 2; }
              else { shakeX = 2; shakeY = 1; }
              (this.screenShake as any).x = f!.facing * shakeX;
              (this.screenShake as any).y = target.airborne ? -shakeY : shakeY;
              this.screenShake.intensity = shakeX;

              // ── Per-move Hitstop (frame freeze) ───────────────────────
              // Light: 40ms | Heavy: 80ms | Special: 120ms
              // Counter-hit adds 60ms | Ultimate: 200ms
              if (f!.activeHit.isUltimate) {
                this.hitFreeze = Math.max(this.hitFreeze, 200);
              } else if (isSpecialMove) {
                this.hitFreeze = Math.max(this.hitFreeze, 120);
              } else if (isHeavyHit) {
                this.hitFreeze = Math.max(this.hitFreeze, 80);
              } else {
                this.hitFreeze = Math.max(this.hitFreeze, 40);
              }

              // Haptic: stronger buzz on player crit, tap on normal hit
              if (f === this.player) this.game.input.vibrate(f!.activeHit.isCrit ? 35 : 12);
              else this.game.input.vibrate(18); // Player was hit

              if (isHeavyHit) {
                this.impactWaves.push({ x: screenX, y: screenY, radius: 40 + f!.activeHit.kb * 3, progress: 0, color: f!.activeHit.isCrit ? '#ffff44' : '#ffffff' });
                // Ground decal on heavy hits
                this.decals.push({
                  x: this.game.renderer.W / 2 + target.x * this.game.renderer.scale,
                  y: this.game.renderer.groundY,
                  radius: (25 + f!.activeHit.kb * 1.2) * this.game.renderer.scale,
                  color: f!.activeHit.isCrit ? '#ffaa00' : '#ff6633',
                  life: 1600, maxLife: 1600,
                });
              }

              if (f!.activeHit.isCrit || f!.activeHit.kb >= 12) {
                this.impactFrameAlpha = 0.4; this.aberrationIntensity = 12;
                this.game.renderer.drawInvertedFrame(50);
              }
              // Counter-hit gold flash
              if (f!.activeHit.isCounter || (target as any).lastHitMeta?.counterHit) {
                this._spawnFloatingText(screenX, screenY - 34, 'COUNTER!', '#ffd700', 22);
                this.impactFrameAlpha = Math.max(this.impactFrameAlpha, 0.32);
                this.aberrationIntensity = Math.max(this.aberrationIntensity, 10);
                this.hitFreeze = Math.max(this.hitFreeze, 60);
                this.screenFlash = { color: '#ffd700', alpha: 0.25 };
              }
              if ((target as any).lastHitMeta?.wallBounce) {
                this.hitFreeze = Math.max(this.hitFreeze, 120);
                this.impactFrameAlpha = Math.max(this.impactFrameAlpha, 0.36);
                this.aberrationIntensity = Math.max(this.aberrationIntensity, 11);
                this.game.audio.play('wallBounce');
              }
              // Ultimate slowmo (200ms hitFreeze + 400ms slowmo via hitFreeze carried over)
              if (f!.activeHit.isUltimate) {
                this.screenFlash = { color: '#ffffff', alpha: 0.5 };
                this.aberrationIntensity = Math.max(this.aberrationIntensity, 18);
              }
          }

          if (f === this.player && dmg > 0) {
            this.currentCombo++; this.maxCombo = Math.max(this.maxCombo, this.currentCombo);
            this.totalDamageDealt += dmg;

            // ── Combo Threshold Events ─────────────────────────────────
            if (f === this.player) this._handleComboThreshold(this.currentCombo, screenX, screenY);
          } else if (f === this.enemy && dmg > 0) {
            this.currentCombo = 0;
            this.totalDamageTaken += dmg;
          }
          else this.hitFreeze = Math.max(this.hitFreeze, 40);
        }
      }
    });
  }

  _triggerKOFinisher(attacker: any, defender: any, screenX: any, screenY: any) {
    this.finisher.active = true;
    this.finisher.timer = 0;
    this.finisher.attacker = attacker;
    this.finisher.defender = defender;

    // Attacker plays their weapon-specific finisher.
    attacker.playKOFinisher?.();
    // Prevent the defender from dying instantly — they absorb the cinematic.
    defender.hp = 0; // already 0, but keep it pinned
    defender.invulnFrames = 99999;

    // Big feedback
    this.screenShake.intensity = 18;
    this.impactFrameAlpha = 0.75;
    this.aberrationIntensity = 18;
    this.hitFreeze = 220;
    this.game.renderer.drawInvertedFrame(120);
    this.screenFlash = { color: '#ffffff', alpha: 0.9 };
    this._spawnParticles(screenX, screenY, '#ffcc33', 30);
    this._spawnFloatingText(screenX, screenY - 40, t('fight.ko'), '#ff2200', 52);
    this._spawnFloatingText(screenX, screenY - 10, 'FINISHER', '#ffcc33', 18);

    // Impact decal under the victim's feet
    this.decals.push({
      x: this.game.renderer.W / 2 + defender.x * this.game.renderer.scale,
      y: this.game.renderer.groundY,
      radius: 45 * this.game.renderer.scale,
      color: attacker.weaponGlow || '#ff6633',
      life: 2400, maxLife: 2400,
    });

    this.game.audio.play('victory');
    (this.game.input as any).vibrate?.(80);
  }

  _checkWallBounce(f: any, half: any) {
    if (Math.abs((f as any).velX) < 5) return;
    if ((f.x <= -half && (f as any).velX < 0) || (f.x >= half && (f as any).velX > 0)) {
      (f as any).velX = -(f as any).velX * 0.5; f.hitstun = Math.max(f.hitstun, 200);
      this.game.audio.play('wallBounce');
      this._spawnParticles(this.game.renderer.W/2 + f.x*this.game.renderer.scale, this.game.renderer.groundY - 50, '#ffaa44', 8);
    }
  }

  _endRound() { this.state = 'roundEnd'; this.timer = 0; if (this.player.hp > this.enemy.hp) (this.player as any).roundWins++; else (this.enemy as any).roundWins++; }

  _updateRoundEnd(dt) {
    if (this.timer > 2000) {
      if ((this.player as any).roundWins >= 2 || (this.enemy as any).roundWins >= 2 || this.roundNumber >= 3) this.state = 'result';
      else { this.roundNumber++; this.player.resetForRound(-120); this.enemy.resetForRound(120); this.state = 'intro'; this.timer = 0; }
    }
  }

  _updateResult(dt: number, input: Input) {
    // Cache the computed rewards once so the result screen shows them
    // before we hand off to endFight (which mutates the save).
    if (!this._resultCache) {
      const won = (this.player as any).roundWins > (this.enemy as any).roundWins;
      const stageRewards = this.stageData?.rewards || { gold: 100, xp: 50 };
      const goldBase = won ? stageRewards.gold : Math.floor((stageRewards.gold || 20) * 0.2);
      const xpBase = won ? stageRewards.xp : Math.floor((stageRewards.xp || 10) * 0.25);
      const comboBonus = Math.floor(this.maxCombo * 5);
      const perfectBonus = (won && this.totalDamageTaken === 0) ? 150 : 0;
      this._resultCache = {
        won,
        gold: goldBase + comboBonus + perfectBonus,
        xp: xpBase + comboBonus,
        comboBonus, perfectBonus,
        combo: this.maxCombo,
        damageDealt: Math.floor(this.totalDamageDealt),
        damageTaken: Math.floor(this.totalDamageTaken),
        perfect: won && this.totalDamageTaken === 0,
      };
    }

    if (this.timer > 1800) {
      const c = this._resultCache;
      const W = this.game.renderer.W, H = this.game.renderer.H;
      const panelH = 280;
      const py = (H - panelH) / 2 - 10;

      // "Change Fighter" button (defeat only) — must be consumed before the full-screen tap
      if (!c.won) {
        const cfW = 150, cfH = 26;
        const cfX = W / 2 - cfW / 2;
        const cfY = py + panelH + 8;
        if (input.consumeTapInRegion(cfX, cfY, cfW, cfH)) {
          // Save rewards-so-far then open charselect so the new fighter starts the same stage
          this.game.endFight(c.won, this.chapter, this.stageIndex, {
            gold: c.gold, xp: c.xp, combo: c.combo,
            damageDealt: c.damageDealt, damageTaken: c.damageTaken,
          });
          // endFight navigates to 'campaign'; from there the player taps the stage to re-enter
          // (we can't go directly to charselect+fight because endFight is async via writeSave)
          return;
        }
      }

      if (input.isKeyJustPressed('Space') || input.consumeTapInRegion(0, 0, 4000, 4000)) {
        this.game.endFight(c.won, this.chapter, this.stageIndex, {
          gold: c.gold,
          xp: c.xp,
          combo: c.combo,
          damageDealt: c.damageDealt,
          damageTaken: c.damageTaken,
        });
      }
    }
  }

  _draw(r: Renderer, input: Input) {
    const W = r.W, H = r.H;

    // Finisher cinematic: apply a subtle zoom centered on the victim.
    if (this.finisher.active && this.finisher.defender) {
      const cx = W / 2 + this.finisher.defender.x * r.scale;
      const cy = r.groundY - 40 * r.scale;
      r.setCamera(cx, cy, this.finisher.zoom);
    } else {
      r.resetCamera();
    }

    if (this.screenShake.intensity > 0.1) r.drawScreenShake(this.screenShake.intensity, (this.screenShake as any).x || 0, (this.screenShake as any).y || 0);

    // Apply Bloom for Specials/Parries
    let bloom = 0;
    if (this.player.state === 'special' || this.enemy.state === 'special' || this.parryFlashTimer > 0) {
        bloom = 15;
    }
    r.setBloom(bloom);

    r.drawFightBackground(this.chapter.background || 'dojo', this.roundTime);

    // Impact decal stamps — drawn on the ground plane behind fighters
    this._drawDecals(r);
    this._drawObjects(r);

    r.drawSkeleton(this.player.skeleton, this.player.getRenderX(r), this.player.getRenderY(r), this.player.facing, (this.player as any).color, (this.player as any).weaponGlow, (this.player as any).bodyScale, (this.player as any).features);
    if ((this.player as any).pet) r.drawPet(this.player.getRenderX(r), this.player.getRenderY(r), this.player.facing, (this.player as any).pet.color || '#fff', this.roundTime);
    
    if (this.assistTimer > 0 && this.assist) {
        r.drawSkeleton(this.assist.skeleton, this.assist.getRenderX(r), this.assist.getRenderY(r), (this.assist as any)._pos.facing, (this.assist as any).color, (this.assist as any).weaponGlow, (this.assist as any).bodyScale, (this.assist as any).features);
    }

    r.drawSkeleton(this.enemy.skeleton, this.enemy.getRenderX(r), this.enemy.getRenderY(r), this.enemy.facing, (this.enemy as any).color, (this.enemy as any).weaponGlow, (this.enemy as any).bodyScale, (this.enemy as any).features);
    if ((this.enemy as any).pet) r.drawPet(this.enemy.getRenderX(r), this.enemy.getRenderY(r), this.enemy.facing, (this.enemy as any).pet.color || '#fff', this.roundTime);
    r.drawParticles(this.particles);

    // Slash trails on top of fighters so they read as weapon arcs
    this._drawSlashTrails(r);

    this.weather.draw();

    this.impactWaves.forEach(w => r.drawImpactWave(w.x, w.y, w.progress, w.radius));

    this.floatingText.forEach(ft => {
      r.drawText(ft.text, ft.x, ft.y, {
        size: ft.size * r.scale,
        color: ft.color,
        style: 'bold italic',
        alpha: ft.life / ft.maxLife,
        shadow: '#000', shadowBlur: 4
      });
    });

    if (this.impactFrameAlpha > 0.01) r.drawImpactFrame(this.impactFrameAlpha);
    if (this.aberrationIntensity > 0.1) r.applyChromaticAberration(this.aberrationIntensity);

    // Parry radial ring — pulses out from the defender on a successful parry.
    if (this.parryFlashTimer > 0) {
      const t = 1 - this.parryFlashTimer / 240;
      const radius = 20 + t * 120;
      const alpha = (1 - t) * 0.8;
      const cx = W / 2 + this.player.x * r.scale;
      const cy = r.groundY - 60 * r.scale;
      r.drawArc(cx, cy, radius, 0, Math.PI * 2, '#00ffff', 4 * (1 - t), alpha);
    }

    this._drawUI(r, W, H);
    this.controls.draw(r);
    if (this.state === 'intro') {
      const text = this.timer < 1000 ? `${t('fight.round')} ${this.roundNumber}` : t('fight.fight');
      r.drawText(text, W/2, H*0.4, { size: 40, color: '#fff', style: 'bold' });
    }
    if (this.state === 'result' && this._resultCache) {
      this._drawResultPanel(r, W, H);
    }

    // Finisher banner — drawn above everything during the cinematic
    if (this.finisher.active) {
      const fadeIn = Math.min(1, this.finisher.timer / 250);
      const fadeOut = Math.min(1, (this.finisher.duration - this.finisher.timer) / 250);
      const alpha = Math.min(fadeIn, fadeOut);
      r.drawRect(0, H * 0.25, W, 4, 'rgba(255,0,0,' + (alpha * 0.6) + ')');
      r.drawRect(0, H * 0.75, W, 4, 'rgba(255,0,0,' + (alpha * 0.6) + ')');
      r.drawText(t('fight.finisher'), W / 2, H * 0.18, {
        size: 20, color: '#ffcc33', style: 'bold italic', alpha,
        shadow: '#ff0000', shadowBlur: 18,
      });
    }
  }

  _drawSlashTrails(r) {
    if (!this.slashTrails.length) return;
    // Group consecutive samples per fighter by color so lines read as arcs
    for (let i = 1; i < this.slashTrails.length; i++) {
      const a = this.slashTrails[i - 1];
      const b = this.slashTrails[i];
      if (a.color !== b.color) continue;
      const t = (a.life + b.life) / (a.maxLife + b.maxLife);
      r.drawLine(a.x, a.y, b.x, b.y, a.color, a.width * t * 1.6, t * 0.85);
    }
  }

  _drawResultPanel(r, W, H) {
    const c = this._resultCache;
    const t0 = Math.min(1, this.timer / 400);
    // Dark backdrop
    r.drawRect(0, 0, W, H, `rgba(0,0,0,${0.55 * t0})`);

    // Panel
    const panelW = Math.min(420, W - 40);
    const panelH = 280;
    const px = (W - panelW) / 2;
    const py = (H - panelH) / 2 - 10;
    r.drawRoundRect(px, py, panelW, panelH, 10,
      c.won ? '#0a1510' : '#150a0a',
      c.won ? '#33cc66' : '#cc3333', t0);

    // Title
    r.drawText(c.won ? 'VICTORY' : 'DEFEAT', W / 2, py + 34, {
      size: 30, color: c.won ? '#66ff88' : '#ff6666',
      style: 'bold italic',
      shadow: c.won ? '#00aa44' : '#aa0000', shadowBlur: 12,
      font: 'serif', alpha: t0,
    });

    // Divider
    r.drawRect(px + 24, py + 60, panelW - 48, 1, 'rgba(255,255,255,0.2)');

    // Row helper — staggered reveal
    const rows = [
      { label: 'Max Combo',        value: `${c.combo} hits` },
      { label: 'Damage Dealt',     value: c.damageDealt },
      { label: 'Damage Taken',     value: c.damageTaken },
      { label: 'Combo Bonus',      value: `+${c.comboBonus} G` },
    ];
    if (c.perfect) rows.push({ label: 'PERFECT!',  value: '+150 G' });

    rows.forEach((row, i) => {
      const rowT = Math.max(0, Math.min(1, (this.timer - 400 - i * 120) / 220));
      if (rowT <= 0) return;
      const y = py + 82 + i * 26;
      r.drawText(row.label, px + 36, y, {
        size: 12, color: '#aaccaa', font: 'monospace', align: 'left', alpha: rowT,
      });
      r.drawText(String(row.value), px + panelW - 36, y, {
        size: 13, color: '#ffffff', font: 'monospace', style: 'bold', align: 'right', alpha: rowT,
      });
    });

    // Reward summary
    const rewardT = Math.max(0, Math.min(1, (this.timer - 400 - rows.length * 120 - 120) / 260));
    if (rewardT > 0) {
      r.drawRect(px + 24, py + panelH - 80, panelW - 48, 1, 'rgba(255,255,255,0.2)');
      r.drawText('REWARDS', W / 2, py + panelH - 64, {
        size: 11, color: '#ffaa33', font: 'monospace', style: 'bold', alpha: rewardT,
      });
      r.drawText(`+${c.gold} GOLD   +${c.xp} XP`, W / 2, py + panelH - 42, {
        size: 18, color: '#ffcc44', font: 'monospace', style: 'bold', alpha: rewardT,
        shadow: '#886600', shadowBlur: 8,
      });
    }

    // Continue prompt + change fighter button
    if (this.timer > 1800) {
      const pulse = 0.5 + 0.5 * Math.sin(this.timer * 0.005);
      r.drawText('Tap anywhere to continue', W / 2, py + panelH - 12, {
        size: 10, color: '#888888', alpha: pulse, font: 'monospace',
      });

      // "Change Fighter" button — only shown on defeat to encourage trying a new skin
      if (!c.won) {
        const cfW = 150, cfH = 26;
        const cfX = W / 2 - cfW / 2;
        const cfY = py + panelH + 8;
        r.drawRoundRect(cfX, cfY, cfW, cfH, 5, '#0a0812', '#aa66ff', 0.85);
        r.drawText('CHANGE FIGHTER', W / 2, cfY + 13, {
          size: 9, color: '#aa66ff', style: 'bold', font: 'monospace',
        });
        // Note: tap is consumed in _updateResult; this is visual only — player taps elsewhere
        // to continue, or we wire a dedicated region here via the renderer canvas coords.
        // The button area is rendered but hit-tested in _updateResult to avoid double-consuming.
        r.drawText('(tap here first)', W / 2, cfY + cfH + 8, {
          size: 7, color: '#443355', font: 'monospace',
        });
      }
    }
  }

  _drawDecals(r) {
    if (!this.decals.length) return;
    for (const d of this.decals) {
      const t = d.life / d.maxLife;
      r.drawEllipse(d.x, d.y, d.radius, d.radius * 0.25, d.color, t * 0.5);
    }
  }

  _drawUI(r, W, H) {
    const barW = W * 0.35, barY = 25;

    // Player HP bar
    r.drawRect(20, barY, barW, 12, '#1a1a1a');
    r.drawRect(20, barY, barW * Math.max(0, this.player.hp / this.player.maxHp), 12, '#44ff44');

    // Enemy HP bar
    r.drawRect(W - 20 - barW, barY, barW, 12, '#1a1a1a');
    const ePct = Math.max(0, this.enemy.hp / this.enemy.maxHp);
    r.drawRect(W - 20 - barW + barW * (1 - ePct), barY, barW * ePct, 12, '#ff4444');

    // Player energy bar (below HP)
    const engBarY = barY + 14;
    const engW = barW * 0.6;
    r.drawRect(20, engBarY, engW, 5, '#111');
    r.drawRect(20, engBarY, engW * Math.max(0, this.player.energy / this.player.maxEnergy), 5, '#4488ff');

    // Player name + HP fraction
    r.drawText(`${this.player.name}  ${Math.ceil(this.player.hp)}/${this.player.maxHp}`, 20 + barW / 2, barY - 5, {
      size: 8, color: '#88cc88', font: 'monospace',
    });
    // Enemy name
    r.drawText(`${this.enemy.name}  ${Math.ceil(this.enemy.hp)}/${this.enemy.maxHp}`, W - 20 - barW / 2, barY - 5, {
      size: 8, color: '#cc8888', font: 'monospace',
    });

    // ── Passive indicator (player) ───────────────────────────
    const passive = (this.player as any).passive;
    if (passive?.name) {
      const PASSIVE_COLORS: Record<string, string> = {
        lifesteal: '#ff4466', lifesteal_strong: '#ff2255', thorns_reflect: '#44ff88',
        burn_on_hit: '#ff6600', poison_on_hit: '#44cc22', chain_lightning: '#66aaff',
        shadow_step: '#8844ff', execute: '#ff2200', iron_wall: '#8899aa',
        chi_flow: '#00aaff', momentum: '#ffaa00', berserker: '#ff4400',
        iaido: '#ccaa44', phantom_shot: '#00ccff', chain_crit: '#ffcc00',
      };
      const pColor = PASSIVE_COLORS[passive.id] || '#aa66ff';
      r.drawRoundRect(18, engBarY + 8, 120, 14, 3, 'rgba(0,0,0,0.5)', pColor, 0.7);
      r.drawText(`✦ ${passive.name}`, 22, engBarY + 15, {
        size: 7, color: pColor, font: 'monospace', align: 'left',
      });
    }

    // ── Status effects on enemy ──────────────────────────────
    const eStatus = (this.enemy as any)._statusEffects;
    if (eStatus) {
      let statusX = W - 20 - barW;
      const STATUS_DEFS = [
        { key: 'burn',   color: '#ff6600', label: '🔥' },
        { key: 'poison', color: '#44cc22', label: '☠' },
        { key: 'freeze', color: '#66aaff', label: '❄' },
        { key: 'stun',   color: '#ffcc00', label: '⚡' },
      ];
      for (const s of STATUS_DEFS) {
        if (eStatus[s.key] && eStatus[s.key] > 0) {
          r.drawText(s.label, statusX, barY + 22, { size: 10, color: s.color, font: 'monospace', align: 'left' });
          statusX += 18;
        }
      }
    }

    // ── Combo display ─────────────────────────────────────────
    if (this.currentCombo > 1) {
      let rank = 'GREAT', col = '#44aaff';
      if (this.currentCombo >= 10) { rank = 'LEGENDARY'; col = '#ff4400'; }
      else if (this.currentCombo >= 5) { rank = 'SUPER'; col = '#ffcc00'; }
      r.drawText(`${this.currentCombo} HIT ${rank}`, W * 0.2, H * 0.3, {
        size: 24, color: col, style: 'bold italic',
      });
    }
  }

  _drawPause(r, input) {
    const W = r.W, H = r.H;
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.72)');

    // Panel
    const pW = 230, pH = 170;
    const px = W / 2 - pW / 2, py = H / 2 - pH / 2;
    r.drawRoundRect(px, py, pW, pH, 10, '#08060f', '#6644aa', 1);

    r.drawText('PAUSED', W / 2, py + 28, {
      size: 22, color: '#bb99ff', style: 'bold', font: 'monospace',
    });

    // Resume button
    const resumeTap = input.consumeTapInRegion(px + 18, py + 50, pW - 36, 36);
    r.drawRoundRect(px + 18, py + 50, pW - 36, 36, 6, '#14103a', '#8866ff', 0.95);
    r.drawText('RESUME', W / 2, py + 68, {
      size: 14, color: '#cc99ff', style: 'bold', font: 'monospace',
    });
    if (resumeTap) { this.paused = false; return; }

    // Restart button (same stage)
    const restartTap = input.consumeTapInRegion(px + 18, py + 94, pW - 36, 32);
    r.drawRoundRect(px + 18, py + 94, pW - 36, 32, 6, '#0a1020', '#4477cc', 0.9);
    r.drawText('RESTART FIGHT', W / 2, py + 110, {
      size: 11, color: '#6699cc', style: 'bold', font: 'monospace',
    });
    if (restartTap) {
      this.game.endFight(false, this.chapter, this.stageIndex,
        { gold: 0, xp: 0, combo: 0, damageDealt: 0, damageTaken: 0 });
      return;
    }

    // Quit button
    const quitTap = input.consumeTapInRegion(px + 18, py + 130, pW - 36, 30);
    r.drawRoundRect(px + 18, py + 130, pW - 36, 30, 6, '#1a0808', '#883333', 0.9);
    r.drawText('QUIT TO MENU', W / 2, py + 145, {
      size: 11, color: '#cc5555', style: 'bold', font: 'monospace',
    });
    if (quitTap) {
      this.game.endFight(false, this.chapter, this.stageIndex,
        { gold: 0, xp: 0, combo: 0, damageDealt: 0, damageTaken: 0 });
    }
  }
}
