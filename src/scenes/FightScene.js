// ── Fight Scene — Core Combat ───────────────────────────────────

import Fighter, { STATES } from '../fighter/Fighter.js';
import AI from '../fighter/AI.js';
import TouchControls from '../ui/TouchControls.js';
import { loadSave } from '../core/Save.js';
import { getItemById, calculateEquipStats } from '../data/Equipment.js';
import { getSkillBonuses } from '../data/Skills.js';
import { getCharacterById } from '../data/Characters.js';
import { getSkinById, applySkinStats } from '../data/Skins.js';

export default class FightScene {
  constructor(game, chapter, stageIndex) {
    this.game = game;
    this.chapter = chapter;
    this.stageIndex = stageIndex;
    this.stageData = chapter.stages[stageIndex];

    // Setup fighters
    this._setupFighters();

    // AI
    this.ai = new AI(this.enemy, this.stageData.enemy.aiDifficulty, this.stageData.enemy.aiStyle);

    // Touch controls
    this.controls = new TouchControls(game.renderer, game.input);

    // Fight state
    this.state = 'intro';  // intro, fight, roundEnd, result
    this.paused = false;
    this.timer = 0;
    this.roundTime = 0;
    this.round = 1;
    this.maxRounds = this.stageData.isBoss ? 3 : 1;
    this.playerRoundWins = 0;
    this.enemyRoundWins = 0;
    this.comboDisplay = 0;
    this.comboDisplayTimer = 0;
    this.hitFreeze = 0;
    this.screenShake = { x: 0, y: 0, intensity: 0 };
    this.screenFlash = { color: '#fff', alpha: 0 };

    // Charge hold tracking
    this.heavyHeld = false;
    this.heavyHeldTime = 0;

    // Visual effect trails
    this.playerTrail = [];
    this.enemyTrail = [];
    this.impactWaves = [];        // [{x, y, radius, progress, color}]
    this.damageFlashIntensity = 0; // Red edge flash when player is hit

    // Combo tracking
    this.currentCombo = 0;
    this.maxCombo = 0;
    this.totalDamageDealt = 0;

    // Result
    this.won = false;
    this.resultTimer = 0;
  }

  _setupFighters() {
    const save = loadSave();
    const equipStats = calculateEquipStats(save.equipped);
    const skillBonuses = getSkillBonuses(save.skills);
    const weapon = getItemById(save.equipped.weapon);

    // Use skin as primary source for appearance + base stats (with tier multiplier)
    const skin = getSkinById(save.selectedSkin || save.selectedCharacter || 'ronin');
    const skinStats = applySkinStats(skin);

    // Skin base stats + RPG progression + equipment
    const baseHp = skinStats.maxHp + save.stats.vitality * 3 + equipStats.hp;
    const baseAtk = skinStats.attack + save.stats.strength * 0.8 + equipStats.attack;
    const baseDef = skinStats.defense + save.stats.vitality * 0.2 + equipStats.defense;
    const baseSpd = skinStats.speed + save.stats.agility * 1.5 + equipStats.speed;
    const baseCrit = skinStats.critChance + save.stats.agility * 0.002 + equipStats.critChance + skillBonuses.critChance;
    const baseEnergy = 100 + save.stats.chi * 2 + equipStats.energy + skillBonuses.energy;
    const baseEnergyRegen = skinStats.energyRegen + save.stats.chi * 0.3 + (equipStats.energyRegen || 0);

    // Skin provides weapon unless player has specific equipment
    const useEquipWeapon = weapon && weapon.id !== 'fists';
    const playerWeaponType = useEquipWeapon ? weapon.type : skin.weaponType;
    const playerWeapon = useEquipWeapon ? weapon.weapon : skin.weapon;
    const playerWeaponGlow = useEquipWeapon ? weapon.glow : skin.weaponGlow;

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
      weaponType: playerWeaponType,
      weapon: playerWeapon,
      weaponGlow: playerWeaponGlow,
      eyeColor: skin.eyeColor,
      color: skin.color,
      bodyScale: skin.bodyScale,
      features: skin.features || null,
      passive: skin.passive || null,
      specials: save.activeSkills.length > 0 ? save.activeSkills : skin.specials,
    });

    // Enemy
    const e = this.stageData.enemy;
    this.enemy = new Fighter({
      name: e.name,
      isPlayer: false,
      facing: -1,
      x: 120,
      maxHp: e.maxHp,
      maxEnergy: 80,
      attack: e.attack,
      defense: e.defense,
      speed: e.speed,
      weaponType: e.weaponType,
      weapon: e.weapon,
      weaponGlow: e.weaponGlow,
      eyeColor: e.eyeColor,
      color: e.color,
      bodyScale: e.bodyScale || 1,
      specials: e.specials || [],
    });

    // Sound callbacks
    const audio = this.game.audio;
    this.player.onSound((s) => audio.play(s));
    this.enemy.onSound((s) => audio.play(s));
  }

  update(dt) {
    const r = this.game.renderer;
    const input = this.game.input;

    // Hit freeze (slow-mo on hit)
    if (this.hitFreeze > 0) {
      this.hitFreeze -= dt;
      dt *= 0.1; // Slow motion during hit freeze
    }

    this.timer += dt;

    // ── Pause toggle ──
    if (input.isKeyJustPressed('Escape') && this.state !== 'result') {
      this.paused = !this.paused;
    }
    if (this.paused) {
      this._drawPause(r, input);
      return;
    }

    // ── State machine ──
    switch (this.state) {
      case 'intro': this._updateIntro(dt); break;
      case 'fight': this._updateFight(dt, input); break;
      case 'roundEnd': this._updateRoundEnd(dt); break;
      case 'result': this._updateResult(dt, input); break;
    }

    // ── Draw ──
    this._draw(r, input);
  }

  // ── INTRO ──

  _updateIntro(dt) {
    if (this.timer > 2000) {
      this.state = 'fight';
      this.timer = 0;
    }
  }

  // ── FIGHT ──

  _updateFight(dt, input) {
    this.roundTime += dt;

    // Player input
    this._handleInput(dt, input);

    // Update fighters
    this.player.update(dt);
    this.enemy.update(dt);

    // AI
    this.ai.update(dt, this.player);

    // Face each other
    this.player.facing = this.player.x < this.enemy.x ? 1 : -1;
    this.enemy.facing = this.enemy.x < this.player.x ? 1 : -1;

    // ── WALL BOUNCE ──
    const arenaHalf = 250;
    this._checkWallBounce(this.player, arenaHalf);
    this._checkWallBounce(this.enemy, arenaHalf);

    // Clamp positions (after wall bounce check)
    this.player.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.player.x));
    this.enemy.x = Math.max(-arenaHalf, Math.min(arenaHalf, this.enemy.x));

    // Push apart if overlapping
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

    // ── Hit detection ──
    this._checkHits();

    // Combo display
    if (this.comboDisplayTimer > 0) {
      this.comboDisplayTimer -= dt;
      if (this.comboDisplayTimer <= 0) this.comboDisplay = 0;
    }

    // Track position trails for shadow trail effect
    const pRx = this.player.getRenderX(this.game.renderer);
    const pRy = this.player.getRenderY(this.game.renderer);
    const eRx = this.enemy.getRenderX(this.game.renderer);
    const eRy = this.enemy.getRenderY(this.game.renderer);
    this.playerTrail.push({ x: pRx, y: pRy });
    this.enemyTrail.push({ x: eRx, y: eRy });
    if (this.playerTrail.length > 5) this.playerTrail.shift();
    if (this.enemyTrail.length > 5) this.enemyTrail.shift();

    // Update impact waves
    for (let i = this.impactWaves.length - 1; i >= 0; i--) {
      this.impactWaves[i].progress += dt / 400;
      if (this.impactWaves[i].progress >= 1) this.impactWaves.splice(i, 1);
    }

    // Decay damage flash
    this.damageFlashIntensity *= 0.92;

    // Screen shake decay
    this.screenShake.intensity *= 0.9;
    this.screenFlash.alpha *= 0.92;

    // ── Check for round end ──
    if (this.player.hp <= 0 || this.enemy.hp <= 0) {
      this._endRound();
    }
  }

  _handleInput(dt, input) {
    const p = this.player;
    if (p.state === 'dead') return;

    let moving = false;

    // Movement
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

    // Jump
    if (input.isKeyJustPressed('KeyW') || input.isKeyJustPressed('ArrowUp') || input.isButtonJustPressed('jump')) {
      p.jump();
    }

    // Aerial attacks (when airborne, intercept before ground attacks)
    if (p.airborne) {
      if (input.isKeyJustPressed('KeyJ') || input.isButtonJustPressed('light')) {
        p.jumpAttack();
      }
      if (input.isKeyJustPressed('KeyK') || input.isKeyJustPressed('KeyS') || input.isKeyJustPressed('ArrowDown') || input.isButtonJustPressed('heavy')) {
        p.diveAttack();
      }
    }

    // ── GRAB (KeyG or touch grab button) ──
    if (!p.airborne) {
      if (input.isKeyJustPressed('KeyG') || input.isButtonJustPressed('grab')) {
        // If we're being grabbed, attempt a tech
        if (p.isBeingGrabbed && p.grabTechWindow > 0) {
          p.techGrab();
        } else {
          p.grab(this.enemy);
        }
      }
    }

    // ── CHARGED ATTACK (hold KeyK / heavy button) ──
    if (!p.airborne) {
      const heavyDown = input.isKeyDown('KeyK') || input.isButtonPressed('heavy');

      if (heavyDown && !this.heavyHeld) {
        // Key just pressed — start tracking hold
        this.heavyHeld = true;
        this.heavyHeldTime = 0;
      }

      if (heavyDown && this.heavyHeld) {
        this.heavyHeldTime += dt;
        // After 250ms of holding, start charge (if not already)
        if (this.heavyHeldTime >= 250 && !p.isCharging && p.canAct()) {
          p.chargeAttack();
        }
      }

      if (!heavyDown && this.heavyHeld) {
        // Key released
        if (p.isCharging) {
          p.releaseCharge();
        } else if (this.heavyHeldTime < 250) {
          // Short tap — normal heavy attack
          if (input.isKeyJustPressed('KeyK') || input.isButtonJustPressed('heavy')) {
            // Already handled by normal attack below, but catch release-on-same-frame
          }
        }
        this.heavyHeld = false;
        this.heavyHeldTime = 0;
      }
    }

    // Attacks (ground only)
    if (!p.airborne) {
      if (input.isKeyJustPressed('KeyJ') || input.isButtonJustPressed('light')) {
        p.attackLight();
      }
      // Only do normal heavy on short press (not when charging)
      if ((input.isKeyJustPressed('KeyK') || input.isButtonJustPressed('heavy')) && !p.isCharging && this.heavyHeldTime < 250) {
        p.attackHeavy();
      }
      if (input.isKeyJustPressed('KeyL') || input.isButtonJustPressed('kick')) {
        p.attackKick();
      }
      if (input.isKeyJustPressed('KeyU') || input.isKeyJustPressed('KeyI')) {
        p.attackHeavyKick();
      }
    }

    // Block (ground only)
    if (input.isKeyDown('KeyS') || input.isKeyDown('ArrowDown') || input.isButtonPressed('block')) {
      if (!p.airborne && p.canAct() && !p.isBlocking) p.block();
    }

    // Dodge
    if (input.isKeyJustPressed('Space') || input.isButtonJustPressed('dodge')) {
      const dir = (input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight')) ? 'forward' : 'back';
      p.dodge(dir);
    }

    // Special
    if (input.isKeyJustPressed('KeyQ') || input.isButtonJustPressed('special')) {
      p.useSpecial(0);
    }
    if (input.isKeyJustPressed('KeyE')) {
      p.useSpecial(1);
    }
  }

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
        const dmg = this.enemy.takeDamage(hit.damage, hit.kb, hit.hitstun, hit.isCrit, this.player, hit.armorBreak || false);
        this.player.hitThisSwing = true;
        this.player.activeHit = null;
        this.player._applyPostHitPassive(dmg, this.enemy);
        this.totalDamageDealt += dmg;
        this.currentCombo++;
        this.comboDisplay = this.currentCombo;
        this.comboDisplayTimer = 1500;
        if (this.currentCombo > this.maxCombo) this.maxCombo = this.currentCombo;

        // ── Counter-attack effects ──
        if (hit.isCounter || this.player.isCounterAttack) {
          this.hitFreeze = 100;
          this.screenFlash = { color: '#ffdd00', alpha: 0.4 };
          this.screenShake.intensity = Math.min(10, hit.kb * 0.7);
          this.enemy.hitEffects.push({
            x: this.enemy.facing * 25,
            y: -35,
            size: 35,
            color: '#ffdd00',
            timer: 0,
            maxTime: 400,
          });
          const impX = this.game.renderer.W / 2 + this.enemy.x * this.game.renderer.scale;
          const impY = this.game.renderer.groundY - 30 * this.game.renderer.scale;
          this.impactWaves.push({ x: impX, y: impY, radius: 60, progress: 0, color: '#ffdd00' });
        }
        // ── Charged attack effects ──
        else if (hit.chargeLevel && hit.chargeLevel >= 2) {
          const shakeAmt = hit.chargeLevel === 3 ? 12 : 6;
          this.screenShake.intensity = shakeAmt;
          this.hitFreeze = hit.chargeLevel === 3 ? 120 : 80;
          this.screenFlash = { color: hit.chargeLevel === 3 ? '#ff8800' : '#ffcc44', alpha: hit.chargeLevel === 3 ? 0.4 : 0.25 };
          const impX = this.game.renderer.W / 2 + this.enemy.x * this.game.renderer.scale;
          const impY = this.game.renderer.groundY - 30 * this.game.renderer.scale;
          this.impactWaves.push({ x: impX, y: impY, radius: 50 + hit.chargeLevel * 15, progress: 0, color: '#ffaa22' });
        } else {
          // Normal effects
          this.hitFreeze = hit.kb >= 10 ? 80 : 40;
          this.screenShake.intensity = Math.min(8, hit.kb * 0.5);
          if (hit.isCrit) {
            this.screenFlash = { color: '#ffff00', alpha: 0.3 };
          }
          if (hit.kb >= 8) {
            const impX = this.game.renderer.W / 2 + this.enemy.x * this.game.renderer.scale;
            const impY = this.game.renderer.groundY - 30 * this.game.renderer.scale;
            this.impactWaves.push({ x: impX, y: impY, radius: 40 + hit.kb * 3, progress: 0, color: hit.isCrit ? '#ffff44' : '#ffffff' });
          }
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
        const eDmg = this.player.takeDamage(hit.damage, hit.kb, hit.hitstun, hit.isCrit, this.enemy, hit.armorBreak || false);
        this.enemy.hitThisSwing = true;
        this.enemy.activeHit = null;
        this.enemy._applyPostHitPassive(eDmg, this.player);
        this.currentCombo = 0;
        this.screenShake.intensity = Math.min(5, hit.kb * 0.3);
        this.screenFlash = { color: '#ff0000', alpha: 0.15 };
        this.damageFlashIntensity = Math.min(0.5, hit.damage * 0.02);
      }
    }

    // ── GRAB HIT DETECTION (proximity-based, not hitbox) ──
    if (this.player.isGrabbing() && this.player.state === STATES.GRAB && this.player.grabStartup <= 0 && this.player._grabTarget === this.enemy) {
      if (this.enemy.isAttacking() && this.enemy.activeHit) {
        this.player.setState(STATES.IDLE);
        this.player._grabTarget = null;
        this.player.grabActive = 0;
      }
    }
    if (this.enemy.isGrabbing() && this.enemy.state === STATES.GRAB && this.enemy.grabStartup <= 0 && this.enemy._grabTarget === this.player) {
      if (this.player.isAttacking() && this.player.activeHit) {
        this.enemy.setState(STATES.IDLE);
        this.enemy._grabTarget = null;
        this.enemy.grabActive = 0;
      }
    }
  }

  _checkWallBounce(fighter, arenaHalf) {
    // Check if fighter is being knocked into a wall
    if (Math.abs(fighter.velX) < 2) return; // Need meaningful velocity

    if (fighter.x <= -arenaHalf && fighter.velX < 0) {
      // Hit left wall — bounce back
      fighter.x = -arenaHalf + 1;
      fighter.velX = -fighter.velX * 0.5; // Bounce with 50% velocity
      fighter.hitstun = Math.max(fighter.hitstun, 200); // Brief stun
      this.screenShake.intensity = Math.max(this.screenShake.intensity, 5);
      this.game.audio.play('wallBounce');

      // Wall spark effects
      for (let i = 0; i < 4; i++) {
        fighter.hitEffects.push({
          x: -arenaHalf - fighter.x + fighter.facing * 5,
          y: -20 - i * 15,
          size: 12 + Math.random() * 8,
          color: '#ffaa44',
          timer: 0,
          maxTime: 200 + Math.random() * 100,
        });
      }
    } else if (fighter.x >= arenaHalf && fighter.velX > 0) {
      // Hit right wall — bounce back
      fighter.x = arenaHalf - 1;
      fighter.velX = -fighter.velX * 0.5;
      fighter.hitstun = Math.max(fighter.hitstun, 200);
      this.screenShake.intensity = Math.max(this.screenShake.intensity, 5);
      this.game.audio.play('wallBounce');

      // Wall spark effects
      for (let i = 0; i < 4; i++) {
        fighter.hitEffects.push({
          x: arenaHalf - fighter.x + fighter.facing * 5,
          y: -20 - i * 15,
          size: 12 + Math.random() * 8,
          color: '#ffaa44',
          timer: 0,
          maxTime: 200 + Math.random() * 100,
        });
      }
    }
  }

  _endRound() {
    const playerWon = this.enemy.hp <= 0;
    if (playerWon) {
      this.playerRoundWins++;
      this.game.audio.play('ko');
    } else {
      this.enemyRoundWins++;
      this.game.audio.play('ko');
    }

    this.screenFlash = { color: '#ffffff', alpha: 0.5 };
    this.screenShake.intensity = 10;

    if (this.playerRoundWins > this.maxRounds / 2 || this.enemyRoundWins > this.maxRounds / 2 || this.round >= this.maxRounds) {
      // Match over
      this.won = this.playerRoundWins > this.enemyRoundWins;
      this.state = 'result';
      this.timer = 0;
      this.resultTimer = 0;
      this.game.audio.play(this.won ? 'victory' : 'defeat');
    } else {
      // Next round
      this.state = 'roundEnd';
      this.timer = 0;
    }
  }

  _updateRoundEnd(dt) {
    if (this.timer > 2000) {
      this.round++;
      this.player.resetForRound(-120);
      this.enemy.resetForRound(120);
      this.state = 'fight';
      this.timer = 0;
      this.roundTime = 0;
    }
  }

  _updateResult(dt, input) {
    this.resultTimer += dt;
    if (this.resultTimer > 1500) {
      // Wait for tap/key
      if (input.taps.length > 0 || input.isKeyJustPressed('Space') || input.isKeyJustPressed('Enter')) {
        this.game.endFight(this.won, this.chapter, this.stageIndex, {
          combo: this.maxCombo,
          damage: this.totalDamageDealt,
          time: this.roundTime,
          gold: this.stageData.rewards.gold,
          xp: this.stageData.rewards.xp,
        });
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
    r.drawFightBackground(this.chapter.background, this.timer);

    // Shadow trails during dodge
    if (this.player.isDodging && this.playerTrail.length > 1) {
      r.drawShadowTrail(this.playerTrail, this.player.color, 0.6);
    }
    if (this.enemy.isDodging && this.enemyTrail.length > 1) {
      r.drawShadowTrail(this.enemyTrail, this.enemy.color, 0.6);
    }

    // Speed lines when moving or attacking
    if (this.player.state === 'walkForward' || this.player.state === 'walkBackward') {
      const prx = this.player.getRenderX(r);
      const pry = this.player.getRenderY(r) - 30 * r.scale;
      r.drawSpeedLines(prx, pry, this.player.facing, 0.6);
    }
    if (this.enemy.state === 'walkForward' || this.enemy.state === 'walkBackward') {
      const erx = this.enemy.getRenderX(r);
      const ery = this.enemy.getRenderY(r) - 30 * r.scale;
      r.drawSpeedLines(erx, ery, this.enemy.facing, 0.6);
    }

    // Energy aura when energy > 90%
    if (this.player.energy / this.player.maxEnergy > 0.9) {
      const prx = this.player.getRenderX(r);
      const pry = this.player.getRenderY(r) - 25 * r.scale;
      const intensity = (this.player.energy / this.player.maxEnergy - 0.9) * 10;
      r.drawEnergyAura(prx, pry, 40, '#00ccff', intensity, this.timer);
    }
    if (this.enemy.energy / this.enemy.maxEnergy > 0.9) {
      const erx = this.enemy.getRenderX(r);
      const ery = this.enemy.getRenderY(r) - 25 * r.scale;
      const intensity = (this.enemy.energy / this.enemy.maxEnergy - 0.9) * 10;
      r.drawEnergyAura(erx, ery, 40, this.enemy.eyeColor, intensity, this.timer);
    }

    // Draw fighters
    this._drawFighter(r, this.player);
    this._drawFighter(r, this.enemy);

    // Hit effects
    this._drawHitEffects(r, this.player);
    this._drawHitEffects(r, this.enemy);

    // Impact waves
    for (const wave of this.impactWaves) {
      r.drawImpactWave(wave.x, wave.y, wave.radius, wave.progress, wave.color);
    }

    ctx.restore();

    // Vignette
    r.drawVignette();

    // Damage flash (red edge flash when player takes damage)
    if (this.damageFlashIntensity > 0.01) {
      r.drawDamageFlash(ctx, W, H, this.damageFlashIntensity, true);
    }

    // Screen flash
    if (this.screenFlash.alpha > 0.01) {
      r.drawScreenFlash(this.screenFlash.color, this.screenFlash.alpha);
    }

    // ── HUD ──
    this._drawHUD(r);

    // ── Touch controls ──
    if (this.state === 'fight') {
      this.controls.resize();
      this.controls.draw();
    }

    // ── State overlays ──
    if (this.state === 'intro') {
      const introAlpha = Math.min(1, this.timer / 500);
      r.drawText('VS', W / 2, H * 0.3, {
        size: 40, color: '#ff4400', style: 'bold', alpha: introAlpha,
        shadow: '#ff0000', shadowBlur: 20,
      });
      r.drawText(this.player.name, W * 0.25, H * 0.5, {
        size: 18, color: '#00ccff', style: 'bold', alpha: introAlpha, font: 'monospace',
      });
      r.drawText(this.enemy.name, W * 0.75, H * 0.5, {
        size: 18, color: this.enemy.eyeColor, style: 'bold', alpha: introAlpha, font: 'monospace',
      });
      if (this.stageData.isBoss) {
        r.drawText('★ BOSS FIGHT ★', W / 2, H * 0.4, {
          size: 14, color: '#ff2200', alpha: introAlpha, font: 'monospace',
        });
      }
      r.drawText(`Round ${this.round}`, W / 2, H * 0.6, {
        size: 14, color: '#886644', alpha: introAlpha, font: 'monospace',
      });
    }

    if (this.state === 'roundEnd') {
      const rAlpha = Math.min(1, this.timer / 300);
      r.drawText(this.playerRoundWins > this.enemyRoundWins ? 'ROUND WON' : 'ROUND LOST', W / 2, H * 0.35, {
        size: 28, color: this.playerRoundWins > this.enemyRoundWins ? '#ffaa00' : '#ff3333',
        style: 'bold', alpha: rAlpha, shadow: '#000', shadowBlur: 10,
      });
    }

    if (this.state === 'result') {
      this._drawResult(r);
    }
  }

  _drawFighter(r, fighter) {
    const rx = fighter.getRenderX(r);
    const ry = fighter.getRenderY(r);

    // Invuln flash
    if (fighter.invulnFrames > 0 && Math.sin(this.timer * 0.02) > 0) return;

    // Parry flash — bright white overlay
    if (fighter.parryFlash > 0) {
      const ctx = r.ctx;
      ctx.save();
      ctx.globalAlpha = fighter.parryFlash / 200;
      r.drawSkeleton(
        fighter.skeleton,
        rx, ry,
        fighter.facing,
        '#ffffff',
        '#ffffff',
        fighter.bodyScale,
      );
      ctx.restore();
    }

    // ── Charge glow — draw glowing overlay when charging ──
    if (fighter.isCharging && fighter.chargeGlow > 0) {
      const ctx = r.ctx;
      ctx.save();
      const glowColors = ['#ffcc44', '#ff8800', '#ff4400'];
      const glowColor = glowColors[Math.min(fighter.chargeLevel - 1, 2)] || '#ffcc44';
      const pulseAlpha = 0.15 + fighter.chargeGlow * 0.35 + Math.sin(this.timer * 0.012) * 0.1;
      ctx.globalAlpha = Math.min(0.6, pulseAlpha);
      r.drawSkeleton(
        fighter.skeleton,
        rx, ry,
        fighter.facing,
        glowColor,
        glowColor,
        fighter.bodyScale * (1 + fighter.chargeGlow * 0.03),
        fighter.features || {},
      );
      ctx.restore();
    }

    // ── Counter window glow — brief gold aura after parry ──
    if (fighter.counterWindow > 0) {
      const ctx = r.ctx;
      ctx.save();
      const cAlpha = (fighter.counterWindow / 500) * 0.3;
      ctx.globalAlpha = cAlpha;
      r.drawSkeleton(
        fighter.skeleton,
        rx, ry,
        fighter.facing,
        '#ffdd00',
        '#ffdd00',
        fighter.bodyScale,
        fighter.features || {},
      );
      ctx.restore();
    }

    r.drawSkeleton(
      fighter.skeleton,
      rx, ry,
      fighter.facing,
      fighter.color,
      fighter.weaponGlow,
      fighter.bodyScale,
      fighter.features || {},
    );

    // Draw airborne shadow on ground when in the air
    if (fighter.airborne && fighter.airY < -5) {
      const ctx = r.ctx;
      const shadowAlpha = Math.max(0.05, 0.3 + fighter.airY * 0.002); // Fades as fighter goes higher
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
      ctx.beginPath();
      const groundRx = r.W / 2 + fighter.x * r.scale;
      const groundRy = r.groundY;
      const shadowW = 20 * r.scale * (1 + fighter.airY * 0.003); // Shrinks when higher
      ctx.ellipse(groundRx, groundRy, Math.max(4, shadowW), 3 * r.scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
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

    // Player passive ability name
    if (this.player.passive) {
      r.drawText(this.player.passive.name, pad + 2, pad + barH + 18, {
        size: 7, color: '#88ccff', font: 'monospace', align: 'left',
      });
    }

    // Enemy HP
    r.drawBar(W - pad - barW, pad, barW, barH, this.enemy.hp / this.enemy.maxHp, '#ff3333', 'rgba(0,0,0,0.5)', '#772222');
    r.drawText(this.enemy.name, W - pad - barW / 2, pad + barH / 2, {
      size: 9, color: '#fff', font: 'monospace',
    });

    // Enemy energy
    r.drawBar(W - pad - barW * 0.7, pad + barH + 4, barW * 0.7, 6, this.enemy.energy / this.enemy.maxEnergy, '#ffaa00', 'rgba(0,0,0,0.3)');

    // Enemy passive ability name
    if (this.enemy.passive) {
      r.drawText(this.enemy.passive.name, W - pad - 2, pad + barH + 18, {
        size: 7, color: '#ff8888', font: 'monospace', align: 'right',
      });
    }

    // Round indicators
    if (this.maxRounds > 1) {
      for (let i = 0; i < this.maxRounds; i++) {
        const px = W / 2 - (this.maxRounds * 12) / 2 + i * 12;
        const won = i < this.playerRoundWins;
        r.ctx.fillStyle = won ? '#ffaa00' : 'rgba(255,255,255,0.2)';
        r.ctx.beginPath();
        r.ctx.arc(px + 6, pad + 8, 4, 0, Math.PI * 2);
        r.ctx.fill();
      }
    }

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

  _drawPause(r, input) {
    // Draw the current fight state behind the overlay
    this._draw(r, input);

    const W = r.W, H = r.H;
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.6)');
    r.drawText('PAUSED', W / 2, H * 0.32, {
      size: 28, color: '#ffffff', style: 'bold', font: 'monospace',
    });

    // Resume
    const btnW = 180, btnH = 42;
    r.drawRoundRect(W / 2 - btnW / 2, H * 0.45, btnW, btnH, 6, '#003344', '#00aacc', 0.8);
    r.drawText('RESUME', W / 2, H * 0.45 + btnH / 2, {
      size: 15, color: '#00ccff', font: 'monospace',
    });
    if (input.getTapInRegion(W / 2 - btnW / 2, H * 0.45, btnW, btnH)) {
      this.paused = false;
    }

    // Quit
    r.drawRoundRect(W / 2 - btnW / 2, H * 0.56, btnW, btnH, 6, '#330011', '#cc3344', 0.8);
    r.drawText('QUIT', W / 2, H * 0.56 + btnH / 2, {
      size: 15, color: '#ff4466', font: 'monospace',
    });
    if (input.getTapInRegion(W / 2 - btnW / 2, H * 0.56, btnW, btnH)) {
      this.game.changeScene('campaign');
    }
  }

  _drawResult(r) {
    const W = r.W, H = r.H;
    const alpha = Math.min(1, this.resultTimer / 500);

    // Overlay
    r.drawRect(0, 0, W, H, 'rgba(0,0,0,0.6)', alpha);

    if (this.won) {
      r.drawText('VICTORY', W / 2, H * 0.25, {
        size: 36, color: '#ffaa00', style: 'bold', alpha,
        shadow: '#ff6600', shadowBlur: 20,
      });
    } else {
      r.drawText('DEFEAT', W / 2, H * 0.25, {
        size: 36, color: '#ff3333', style: 'bold', alpha,
        shadow: '#ff0000', shadowBlur: 20,
      });
    }

    const stats = [
      `Max Combo: ${this.maxCombo}`,
      `Damage Dealt: ${Math.floor(this.totalDamageDealt)}`,
      this.won ? `Gold: +${this.stageData.rewards.gold}` : '',
      this.won ? `XP: +${this.stageData.rewards.xp}` : '',
    ].filter(Boolean);

    stats.forEach((s, i) => {
      r.drawText(s, W / 2, H * 0.42 + i * 24, {
        size: 13, color: '#ccaa77', font: 'monospace', alpha,
      });
    });

    if (this.resultTimer > 1500) {
      r.drawText('Tap to continue', W / 2, H * 0.75, {
        size: 13, color: '#887766', font: 'monospace',
        alpha: 0.5 + Math.sin(this.resultTimer * 0.004) * 0.3,
      });
    }
  }
}
