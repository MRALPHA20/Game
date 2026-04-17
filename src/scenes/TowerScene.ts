// ── Tower Scene — Rogue-like "Tower of Trials" ─────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import AI from '../fighter/AI.js';
import TouchControls from '../ui/TouchControls.js';
import Weather from '../core/Weather.js';
import { loadSave, writeSave, addGems, addGold, spendGems } from '../core/Save.js';
import { getSkinById, applySkinStats } from '../data/Skins.js';
import ads from '../core/Ads.js';
import appReview from '../core/AppReview.js';
import { getSkillBonuses } from '../data/Skills.js';
import { getEquipmentStats } from '../data/Equipment.js';
import { CHAPTERS } from '../data/Enemies.js';
import Renderer from '../core/Renderer.js';
import Input from '../core/Input.js';

const CURSED_BUFFS = [
  { id: 'glass',     name: 'Glass Cannon',    desc: '+80% Attack, -50% Max HP',     icon: '💎' },
  { id: 'vampire',   name: 'Vampiric Hunger', desc: '15% Lifesteal, bleed -1% HP/sec', icon: '🧛' },
  { id: 'titan',     name: 'Titan Armor',     desc: '+100% Defense, -40% Speed',    icon: '🛡️' },
  { id: 'berserk',   name: 'Berserker Soul',  desc: 'DMG increases as HP drops',    icon: '💢' },
  { id: 'speedster', name: 'Light Speed',     desc: '+50% Speed, -30% Attack',      icon: '⚡' },
];

/** Milestone floors and their rewards */
const MILESTONES: Record<number, { gold: number; gems: number; title?: string }> = {
  10:  { gold: 200,  gems: 0  },
  25:  { gold: 500,  gems: 1  },
  50:  { gold: 1000, gems: 3  },
  75:  { gold: 2000, gems: 5  },
  100: { gold: 5000, gems: 10, title: 'Tower Master' },
};

/** Curse dot colors for HUD */
const CURSE_COLORS: Record<string, string> = {
  glass:     '#88ccff',
  vampire:   '#cc0044',
  titan:     '#6688aa',
  berserk:   '#ff4400',
  speedster: '#ffee00',
};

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
  state: 'intro' | 'fight' | 'curse' | 'break' | 'continue' | 'result';
  timer: number;
  player!: Fighter;
  enemy!: Fighter;
  ai!: AI;
  activeCurses: string[] = [];

  /** Track how many times the player has continued this run */
  continueCount: number = 0;
  /** Rewarded ad continue used this run (one ad continue per run) */
  private _adContinueUsed: boolean = false;
  /** Personal best loaded at start */
  bestFloor: number = 0;
  /** Whether a "NEW BEST!" banner is actively showing */
  private _newBestTimer: number = 0;
  /** Whether we already claimed the NEW BEST banner on this floor */
  private _newBestShown: boolean = false;
  /** Milestones already granted this run */
  private _milestonesGranted: Set<number> = new Set();
  /** Floating milestone timer */
  private _milestoneTimer: number = 0;
  private _milestoneText: string = '';
  /** Boss floor flash timer */
  private _bossFlashTimer: number = 0;
  /** Run start time for total-time tracking on result screen */
  private _runStartTime: number = 0;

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
    this._runStartTime = Date.now();

    // Load personal best
    const save = loadSave();
    this.bestFloor = save.towerProgress?.bestFloor ?? 0;

    this._setupPlayer();
    this._nextFloor();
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

    // Boss floor: trigger red-flash indicator
    if (isBossFloor) {
      this._bossFlashTimer = 1800; // ms
    }

    // Check for NEW BEST
    if (this.floor > this.bestFloor && !this._newBestShown) {
      this._newBestTimer = 2500;
      this._newBestShown = true;
    }

    // Check milestones
    if (MILESTONES[this.floor] && !this._milestonesGranted.has(this.floor)) {
      this._grantMilestone(this.floor);
    }
  }

  _grantMilestone(floor: number) {
    const m = MILESTONES[floor];
    if (!m) return;
    this._milestonesGranted.add(floor);

    addGold(m.gold);
    if (m.gems > 0) addGems(m.gems);

    if (m.title) {
      const save = loadSave();
      if (!save.titles.includes(m.title)) {
        save.titles.push(m.title);
        writeSave(save);
      }
    }

    this._milestoneText = `MILESTONE! +${m.gold} Gold${m.gems > 0 ? ` +${m.gems} Gems` : ''}${m.title ? ` +Title: ${m.title}` : ''}`;
    this._milestoneTimer = 3000;
    // Screen flash
    this.impactFrameAlpha = Math.max(this.impactFrameAlpha, 0.6);
    this.game.audio.play('victory');
  }

  _saveBestFloor() {
    const isNewBest = this.floor > this.bestFloor;
    if (isNewBest) this.bestFloor = this.floor;

    const save = loadSave();
    if (this.floor > save.towerProgress.bestFloor) {
      save.towerProgress.bestFloor = this.floor;
      writeSave(save);
    }

    // Request review when player achieves a meaningful personal best (floor 10+)
    if (isNewBest && this.floor >= 10) {
      appReview.requestReview('tower_new_best_floor');
    }
  }

  _pickEnemy() {
    const chapter = CHAPTERS[Math.min(Math.floor(this.floor / 4), CHAPTERS.length - 1)];
    const stages = chapter.stages.filter(s => !s.isBoss);
    return stages[Math.floor(Math.random() * stages.length)].enemy;
  }

  _pickBoss() {
    const chapter = CHAPTERS[Math.min(Math.floor(this.floor / 5), CHAPTERS.length - 1)];
    return chapter.stages.find(s => s.isBoss)!.enemy;
  }

  update(dt: number) {
    const r = this.game.renderer;
    const input = this.game.input;

    // Escape → menu (save best floor first)
    if (input.isKeyJustPressed('Escape')) {
      this._saveBestFloor();
      this.game.changeScene('menu');
      return;
    }

    this.timer += dt;
    this.weather.update(dt, [this.player, this.enemy]);
    this._updateFX(dt);

    switch (this.state) {
      case 'intro':
        if (this.timer > 2000) { this.state = 'fight'; this.timer = 0; }
        break;
      case 'fight':
        this._updateFight(dt, input);
        break;
      case 'curse':
        this._updateCurseSelection(input);
        break;
      case 'break':
        if (this.timer > 1500) { this._nextFloor(); this.state = 'fight'; this.timer = 0; }
        break;
      case 'continue':
        this._updateContinueScreen(input);
        break;
      case 'result':
        this._updateResult(input, r);
        break;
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
      this.player._health.hp -= this.player._health.maxHp * 0.01 * (dt / 1000);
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
      // Partial HP restore on floor clear
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + this.player.maxHp * 0.15);
    } else if (this.player.hp <= 0) {
      // Player died — show CONTINUE? overlay
      this.state = 'continue';
      this.timer = 0;
    }
  }

  _updateContinueScreen(input: Input) {
    const r = this.game.renderer;
    const W = r.W, H = r.H;

    const save = loadSave();
    const isFirstContinue = this.continueCount === 0;
    const canAfford = isFirstContinue || save.gems >= 1;

    // "YES / PAY GEM" button
    if (input.consumeTapInRegion(W / 2 - 120, H * 0.62, 100, 50)) {
      if (canAfford) {
        if (!isFirstContinue) spendGems(1);
        this.continueCount++;
        this.player._health.hp = this.player._health.maxHp * 0.5;
        this._rebuildEnemy();
        this.state = 'fight';
        this.timer = 0;
      }
    }

    // "WATCH AD" button — one per run, only if ad continue not yet used
    if (!this._adContinueUsed) {
      if (input.consumeTapInRegion(W / 2 - 55, H * 0.72, 110, 42)) {
        this._adContinueUsed = true;
        ads.showRewardAd().then(earned => {
          if (earned) {
            this.continueCount++;
            this.player._health.hp = this.player._health.maxHp * 0.75;
            this._rebuildEnemy();
            this.state = 'fight';
            this.timer = 0;
          } else {
            // ad dismissed without reward — flag stays used, player still on continue screen
          }
        });
      }
    }

    // "NO" button
    if (input.consumeTapInRegion(W / 2 + 20, H * 0.62, 100, 50)) {
      this._saveBestFloor();
      this.state = 'result';
      this.timer = 0;
    }
  }

  /** Rebuild the enemy for the current floor (used on continue) */
  _rebuildEnemy() {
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

  _updateResult(input: Input, r: Renderer) {
    const W = r.W, H = r.H;
    if (this.timer < 1000) return; // brief lock-out

    // "Play Again" button
    if (input.getTapInRegion(W / 2 - 130, H * 0.75, 110, 48)) {
      this.game.changeScene('tower');
      return;
    }
    // "Menu" button
    if (input.getTapInRegion(W / 2 + 20, H * 0.75, 110, 48)) {
      this.game.changeScene('menu');
    }
  }

  _updateCurseSelection(input: Input) {
    const r = this.game.renderer;
    const W = r.W, H = r.H;
    const pool = [...CURSED_BUFFS];
    for (let i = 0; i < 3; i++) {
      const bx = W / 2 - 100, by = H * 0.4 + i * 75;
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
    switch (id) {
      case 'glass':     this.player._combat.attack *= 1.8; this.player._health.maxHp *= 0.5; this.player._health.hp = Math.min(this.player.hp, this.player.maxHp); break;
      case 'titan':     this.player._combat.defense *= 2.0; this.player._combat.speed *= 0.6; break;
      case 'speedster': this.player._combat.speed *= 1.5; this.player._combat.attack *= 0.7; break;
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
        if (Math.abs(f.x + hb.x * f.facing - target.x) < hb.w && Math.abs(hb.y + f.airY - target.airY) < hb.h + 20) {
          const dmg = target.takeDamage(f.activeHit.damage, f.activeHit.kb, f.activeHit.hitstun, f.activeHit.isCrit, f);
          f.hitThisSwing = true;
          if (f === this.player && this.activeCurses.includes('vampire')) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + dmg * 0.15);
          }
          this.screenShake.intensity = Math.min(8, f.activeHit.kb * 0.5);
          (this.screenShake as any).x = f.facing;
          (this.screenShake as any).y = target.airborne ? -0.35 : -0.15;
          if (f.activeHit.isCounter || (target as any).lastHitMeta?.counterHit) {
            this.impactFrameAlpha = Math.max(this.impactFrameAlpha, 0.3);
            this.aberrationIntensity = Math.max(this.aberrationIntensity, 10);
          }
          if ((target as any).lastHitMeta?.wallBounce) this.game.audio.play('wallBounce');
          if (f.activeHit.isCrit) this.game.renderer.drawInvertedFrame(50);
          // Haptic feedback
          if (f === this.player) this.game.input.vibrate(f.activeHit.isCrit ? 35 : 12);
          else this.game.input.vibrate(18);
        }
      }
    });
  }

  _updateFX(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].life -= dt;
      if (this.particles[i].life <= 0) this.particles.splice(i, 1);
    }
    // Fixed decay: 0.85 (was 0.9)
    this.screenShake.intensity *= 0.85;
    (this.screenShake as any).x = ((this.screenShake as any).x || 0) * 0.8;
    (this.screenShake as any).y = ((this.screenShake as any).y || 0) * 0.8;
    this.impactFrameAlpha *= 0.7;
    this.aberrationIntensity *= 0.8;

    if (this._newBestTimer > 0) this._newBestTimer -= dt;
    if (this._milestoneTimer > 0) this._milestoneTimer -= dt;
    if (this._bossFlashTimer > 0) this._bossFlashTimer -= dt;
  }

  _draw(r: Renderer) {
    const W = r.W, H = r.H;
    r.drawFightBackground(this.currentBackground, this.totalTime);

    // Boss floor red tint flash
    if (this._bossFlashTimer > 0 && this.state !== 'result') {
      const alpha = Math.min(0.35, (this._bossFlashTimer / 1800) * 0.35);
      r.drawRect(0, 0, W, H, `rgba(180,0,0,${alpha.toFixed(2)})`);
    }

    r.drawSkeleton(this.player.skeleton, r.W / 2 + this.player.x * r.scale, r.groundY + this.player.airY * r.scale, this.player.facing, (this.player as any).color);
    r.drawSkeleton(this.enemy.skeleton, r.W / 2 + this.enemy.x * r.scale, r.groundY + this.enemy.airY * r.scale, this.enemy.facing, (this.enemy as any).color);

    if (this.screenShake.intensity > 0.1) r.drawScreenShake(this.screenShake.intensity, (this.screenShake as any).x || 0, (this.screenShake as any).y || 0);

    this.weather.draw();
    this.controls.draw(r);

    // ── HUD ────────────────────────────────────────────────────────
    this._drawHUD(r, W, H);

    // ── Overlays ───────────────────────────────────────────────────
    if (this.state === 'intro') {
      this._drawBossFloorIndicator(r, W, H);
    }

    if (this.state === 'curse') {
      this._drawCurseOverlay(r, W, H);
    }

    if (this.state === 'continue') {
      this._drawContinueOverlay(r, W, H);
    }

    if (this.state === 'result') {
      this._drawResultScreen(r, W, H);
    }

    // ── Floating notifications ─────────────────────────────────────
    if (this._milestoneTimer > 0) {
      const alpha = Math.min(1, this._milestoneTimer / 600);
      r.drawText(this._milestoneText, W / 2, H * 0.25, { size: 18, color: '#ffcc00', style: 'bold', alpha, shadow: '#000000', shadowBlur: 6 });
    }

    if (this._newBestTimer > 0) {
      const alpha = Math.min(1, this._newBestTimer / 600);
      r.drawText('NEW BEST!', W / 2, H * 0.2, { size: 22, color: '#00ffcc', style: 'bold', alpha, shadow: '#000000', shadowBlur: 8 });
    }
  }

  _drawHUD(r: Renderer, W: number, H: number) {
    if (this.state === 'result') return;

    const BAR_W = 180, BAR_H = 14;
    const pHp = Math.max(0, this.player.hp / this.player.maxHp);
    const eHp = Math.max(0, this.enemy.hp / this.enemy.maxHp);

    // Player HP bar — left side
    r.drawBar(16, 18, BAR_W, BAR_H, pHp, '#ff4400', '#330a00', '#ff6600');
    r.drawText(`${Math.ceil(this.player.hp)}/${this.player.maxHp}`, 16 + BAR_W / 2, 18 + BAR_H / 2, { size: 9, color: '#fff', style: 'bold' });
    r.drawText(this.player.name, 16, 10, { size: 9, color: '#ffaa88', align: 'left' });
    // Energy bar
    const energyFrac = Math.max(0, Math.min(1, this.player.energy / this.player.maxEnergy));
    r.drawBar(16, 36, BAR_W, 5, energyFrac, '#4488ff', '#001133', '#00aaff');
    // Passive indicator
    const passive = (this.player as any).passive;
    if (passive?.name) {
      r.drawText(`✦ ${passive.name}`, 16, 46, { size: 7, color: '#8888ff', align: 'left', font: 'monospace' });
    }

    // Enemy HP bar — right side
    r.drawBar(W - 16 - BAR_W, 18, BAR_W, BAR_H, eHp, '#0088ff', '#000a22', '#0044cc');
    r.drawText(`${Math.ceil(this.enemy.hp)}/${this.enemy.maxHp}`, W - 16 - BAR_W / 2, 18 + BAR_H / 2, { size: 9, color: '#fff', style: 'bold' });
    r.drawText(this.enemy.name, W - 16, 10, { size: 9, color: '#88aaff', align: 'right' });

    // Floor — center top (large)
    r.drawText(`FLOOR ${this.floor}`, W / 2, 22, { size: 22, color: '#ffcc00', style: 'bold', shadow: '#000', shadowBlur: 6 });

    // Personal best — below floor
    const bestLabel = `BEST: ${this.bestFloor}`;
    r.drawText(bestLabel, W / 2, 44, { size: 11, color: '#cc9900' });

    // Score — top-left below HP bar
    r.drawText(`SCORE: ${this.score}`, 16, 46, { size: 10, color: '#ffffff', align: 'left' });

    // Active curses — colored dots at bottom
    if (this.activeCurses.length > 0) {
      const dotR = 7;
      const startX = W / 2 - (this.activeCurses.length * (dotR * 2 + 4)) / 2 + dotR;
      this.activeCurses.forEach((id, i) => {
        const cx = startX + i * (dotR * 2 + 4);
        const cy = H - 24;
        r.drawRect(cx - dotR, cy - dotR, dotR * 2, dotR * 2, CURSE_COLORS[id] || '#ffffff');
      });
    }

    // Boss floor indicator (during fight state too, for a few seconds)
    if (this._bossFlashTimer > 0 && this.floor % 5 === 0) {
      r.drawText('BOSS FLOOR', W / 2, 70, { size: 16, color: '#ff2200', style: 'bold', shadow: '#000', shadowBlur: 4 });
    }
  }

  _drawBossFloorIndicator(r: Renderer, W: number, H: number) {
    if (this.floor % 5 !== 0) return;
    r.drawText('⚠ BOSS FLOOR ⚠', W / 2, H / 2, { size: 28, color: '#ff2200', style: 'bold', shadow: '#000', shadowBlur: 10 });
  }

  _drawCurseOverlay(r: Renderer, W: number, H: number) {
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.8)');
    r.drawText('CHOOSE YOUR CURSE', W / 2, H * 0.3, { size: 24, color: '#ff4400', style: 'bold' });
    CURSED_BUFFS.slice(0, 3).forEach((c, i) => {
      const bx = W / 2 - 100, by = H * 0.4 + i * 75;
      r.drawRoundRect(bx, by, 200, 65, 8, '#1a0a0a', '#ff4400', 0.9);
      r.drawText(c.name, W / 2, by + 20, { size: 14, color: '#fff', style: 'bold' });
      r.drawText(c.desc, W / 2, by + 45, { size: 10, color: '#aaa' });
    });
  }

  _drawContinueOverlay(r: Renderer, W: number, H: number) {
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.85)');
    r.drawText('CONTINUE?', W / 2, H * 0.38, { size: 30, color: '#ff4400', style: 'bold', shadow: '#000', shadowBlur: 8 });
    r.drawText(`Floor ${this.floor}`, W / 2, H * 0.46, { size: 18, color: '#ffffff' });

    const save = loadSave();
    const isFirstContinue = this.continueCount === 0;
    if (isFirstContinue) {
      r.drawText('First continue: FREE (respawn at 50% HP)', W / 2, H * 0.52, { size: 12, color: '#88ff88' });
    } else {
      const hasGems = save.gems >= 1;
      const gemLabel = hasGems ? `Cost: 1 Gem (you have ${save.gems})` : `Not enough Gems (have ${save.gems})`;
      r.drawText(gemLabel, W / 2, H * 0.52, { size: 12, color: hasGems ? '#88ccff' : '#ff4444' });
    }

    // YES button
    const canAfford = isFirstContinue || save.gems >= 1;
    r.drawRoundRect(W / 2 - 120, H * 0.62, 100, 50, 8, canAfford ? '#004400' : '#330000', canAfford ? '#00cc44' : '#660000', 1);
    r.drawText(isFirstContinue ? 'FREE' : '1 GEM', W / 2 - 70, H * 0.62 + 15, { size: 11, color: canAfford ? '#00ff88' : '#884444', style: 'bold' });
    r.drawText('CONTINUE', W / 2 - 70, H * 0.62 + 32, { size: 9, color: canAfford ? '#00dd66' : '#664444' });

    // WATCH AD button (one per run)
    if (!this._adContinueUsed) {
      r.drawRoundRect(W / 2 - 55, H * 0.72, 110, 42, 8, '#003333', '#00ddcc', 1);
      r.drawText('WATCH AD', W / 2, H * 0.72 + 14, { size: 10, color: '#00ffee', style: 'bold' });
      r.drawText('FREE REVIVE (75% HP)', W / 2, H * 0.72 + 30, { size: 7, color: '#00bbaa' });
    }

    // NO button
    r.drawRoundRect(W / 2 + 20, H * 0.62, 100, 50, 8, '#330000', '#cc2200', 1);
    r.drawText('GIVE UP', W / 2 + 70, H * 0.62 + 25, { size: 13, color: '#ff4400', style: 'bold' });
  }

  _drawResultScreen(r: Renderer, W: number, H: number) {
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.92)');

    // Title
    r.drawText('TOWER FAILED', W / 2, H * 0.22, { size: 30, color: '#ff0000', style: 'bold', shadow: '#000', shadowBlur: 8 });

    // Floor vs personal best
    const isNewBest = this.floor >= this.bestFloor;
    r.drawText(`Floor Reached: ${this.floor}`, W / 2, H * 0.35, { size: 20, color: '#ffffff' });
    r.drawText(`Personal Best: ${Math.max(this.floor, this.bestFloor)}`, W / 2, H * 0.43, { size: 16, color: '#ffcc00' });
    if (isNewBest) {
      r.drawText('NEW BEST!', W / 2, H * 0.50, { size: 14, color: '#00ffcc', style: 'bold' });
    }

    // Score
    r.drawText(`Score: ${this.score}`, W / 2, H * 0.57, { size: 16, color: '#aaffaa' });

    // Total time
    const secs = Math.floor(this.totalTime / 1000);
    const mins = Math.floor(secs / 60);
    const timeStr = `${mins}m ${secs % 60}s`;
    r.drawText(`Time: ${timeStr}`, W / 2, H * 0.63, { size: 14, color: '#aaaaff' });

    // Buttons (shown after 1s lock-out)
    if (this.timer >= 1000) {
      // Play Again
      r.drawRoundRect(W / 2 - 130, H * 0.75, 110, 48, 8, '#003300', '#00cc44', 1);
      r.drawText('Play Again', W / 2 - 75, H * 0.75 + 24, { size: 14, color: '#00ff88', style: 'bold' });

      // Menu
      r.drawRoundRect(W / 2 + 20, H * 0.75, 110, 48, 8, '#220000', '#cc2200', 1);
      r.drawText('Menu', W / 2 + 75, H * 0.75 + 24, { size: 14, color: '#ff4400', style: 'bold' });
    }
  }
}
