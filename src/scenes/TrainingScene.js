// ── Training Scene — Practice Mode ──────────────────────────────
// Non-attacking dummy, combo counter, move list, frame data, hitbox toggle
// Uses enhanced visual effects from Renderer.js

import Fighter, { STATES } from '../fighter/Fighter.js';
import TouchControls from '../ui/TouchControls.js';
import { loadSave } from '../core/Save.js';
import { getItemById, calculateEquipStats } from '../data/Equipment.js';
import { getSkillBonuses } from '../data/Skills.js';
import { getSkinById, applySkinStats } from '../data/Skins.js';

const DUMMY_MODES = ['Stand', 'Block', 'Random'];

export default class TrainingScene {
  constructor(game) {
    this.game = game;
    this.time = 0;

    this._setupFighters();
    this.controls = new TouchControls(game.renderer, game.input);

    // Training state
    this.dummyMode = 0; // index into DUMMY_MODES
    this.comboCount = 0;
    this.comboDamage = 0;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.bestDamage = 0;
    this.lastHitDamage = 0;
    this.lastHitTimer = 0;
    this.showHitboxes = false;
    this.hpResetTimer = 0;

    // Frame data for last used move
    this.lastMoveFrameData = null;

    // Screen effects
    this.screenShake = { intensity: 0 };
    this.screenFlash = { color: '#fff', alpha: 0 };
    this.hitFreeze = 0;
    this.impactWaves = [];

    // Position trails for shadow trail effect
    this.playerTrail = [];
    this.dummyTrail = [];
  }

  _setupFighters() {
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
      name: skin.name, isPlayer: true, facing: 1, x: -100,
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
      eyeColor: skin.eyeColor, color: skin.color,
      bodyScale: skin.bodyScale,
      features: skin.features || null,
      specials: save.activeSkills.length > 0 ? save.activeSkills : skin.specials,
    });

    // Training dummy — high HP, doesn't attack
    this.dummy = new Fighter({
      name: 'Training Dummy', isPlayer: false, facing: -1, x: 100,
      maxHp: 9999, maxEnergy: 100,
      attack: 0, defense: 0, speed: 0, critChance: 0,
      weaponType: 'fists', weapon: null, weaponGlow: null,
      eyeColor: '#666666', color: '#222222', bodyScale: 1.1,
      specials: [],
    });

    const audio = this.game.audio;
    this.player.onSound((s) => audio.play(s));
    this.dummy.onSound((s) => audio.play(s));
  }

  update(dt) {
    const r = this.game.renderer;
    const input = this.game.input;

    if (this.hitFreeze > 0) { this.hitFreeze -= dt; dt *= 0.1; }
    this.time += dt;

    // ── Input ──
    this._handleInput(dt, input);

    // ── Update fighters ──
    this.player.update(dt);
    this.dummy.update(dt);

    // Dummy behavior
    if (DUMMY_MODES[this.dummyMode] === 'Block') {
      if (this.dummy.canAct() && !this.dummy.isBlocking) this.dummy.block();
    } else if (DUMMY_MODES[this.dummyMode] === 'Random') {
      if (this.dummy.canAct() && Math.random() < 0.01) this.dummy.block();
    }

    // Face each other
    this.player.facing = this.player.x < this.dummy.x ? 1 : -1;
    this.dummy.facing = this.dummy.x < this.player.x ? 1 : -1;

    // Clamp
    this.player.x = Math.max(-250, Math.min(250, this.player.x));
    this.dummy.x = Math.max(-250, Math.min(250, this.dummy.x));

    // Push apart
    const dist = Math.abs(this.player.x - this.dummy.x);
    if (dist < 30) {
      const push = (30 - dist) / 2;
      if (this.player.x < this.dummy.x) { this.player.x -= push; this.dummy.x += push; }
      else { this.player.x += push; this.dummy.x -= push; }
    }

    // ── Hit detection ──
    this._checkHits();

    // Combo timer
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) { this.comboCount = 0; this.comboDamage = 0; }
    }

    // HP reset after 3s of not being hit
    if (this.hpResetTimer > 0) {
      this.hpResetTimer -= dt;
      if (this.hpResetTimer <= 0) {
        this.dummy.hp = this.dummy.maxHp;
        this.dummy.velX = 0;
        this.dummy.x = 100;
        if (this.dummy.state !== STATES.IDLE) this.dummy.setState(STATES.IDLE);
      }
    }

    // Last hit damage display
    if (this.lastHitTimer > 0) this.lastHitTimer -= dt;

    // Update impact waves
    for (let i = this.impactWaves.length - 1; i >= 0; i--) {
      this.impactWaves[i].progress += dt / 400;
      if (this.impactWaves[i].progress >= 1) this.impactWaves.splice(i, 1);
    }

    // Track position trails for shadow trail
    const pRx = this.player.getRenderX(r);
    const pRy = this.player.getRenderY(r);
    this.playerTrail.push({ x: pRx, y: pRy });
    if (this.playerTrail.length > 5) this.playerTrail.shift();

    // Decay effects
    this.screenShake.intensity *= 0.9;
    this.screenFlash.alpha *= 0.92;

    // Toggle hitboxes
    if (input.isKeyJustPressed('KeyH')) {
      this.showHitboxes = !this.showHitboxes;
    }
    // Toggle dummy mode
    if (input.isKeyJustPressed('KeyN') || input.isKeyJustPressed('KeyT')) {
      this.dummyMode = (this.dummyMode + 1) % DUMMY_MODES.length;
    }
    // Back to menu
    if (input.isKeyJustPressed('Escape')) {
      this.game.changeScene('menu'); return;
    }
    const backTap = input.getTapInRegion(10, 10, 80, 32);
    if (backTap) { this.game.changeScene('menu'); return; }

    // ── Draw ──
    this._draw(r);
  }

  _handleInput(dt, input) {
    const p = this.player;
    let moving = false;

    if (input.isKeyDown('KeyD') || input.isKeyDown('ArrowRight') || input.isButtonPressed('right')) {
      if (p.facing === 1) p.moveForward(dt); else p.moveBackward(dt); moving = true;
    } else if (input.isKeyDown('KeyA') || input.isKeyDown('ArrowLeft') || input.isButtonPressed('left')) {
      if (p.facing === -1) p.moveForward(dt); else p.moveBackward(dt); moving = true;
    }
    if (!moving && (p.state === 'walkForward' || p.state === 'walkBackward')) p.stopMoving();

    // Jump
    if (input.isKeyJustPressed('KeyW') || input.isKeyJustPressed('ArrowUp') || input.isButtonJustPressed('jump')) {
      if (p.jump) p.jump();
    }

    // Aerial attacks
    if (p.airborne) {
      if (input.isKeyJustPressed('KeyJ') || input.isButtonJustPressed('light')) {
        if (p.jumpAttack) p.jumpAttack();
      }
      if (input.isKeyJustPressed('KeyK') || input.isKeyJustPressed('KeyS') || input.isKeyJustPressed('ArrowDown') || input.isButtonJustPressed('heavy')) {
        if (p.diveAttack) p.diveAttack();
      }
    }

    // Ground attacks
    if (!p.airborne) {
      if (input.isKeyJustPressed('KeyJ') || input.isButtonJustPressed('light')) {
        p.attackLight();
        this._recordFrameData('Light Attack', p.moveSet.light);
      }
      if (input.isKeyJustPressed('KeyK') || input.isButtonJustPressed('heavy')) {
        p.attackHeavy();
        this._recordFrameData('Heavy Attack', p.moveSet.heavy);
      }
      if (input.isKeyJustPressed('KeyL') || input.isButtonJustPressed('kick')) {
        p.attackKick();
        this._recordFrameData('Kick', p.moveSet.kick);
      }
      if (input.isKeyJustPressed('KeyU') || input.isKeyJustPressed('KeyI')) {
        p.attackHeavyKick();
        this._recordFrameData('Heavy Kick', p.moveSet.heavyKick);
      }
    }

    // Block (ground only)
    if (input.isKeyDown('KeyS') || input.isKeyDown('ArrowDown') || input.isButtonPressed('block')) {
      if (!p.airborne && p.canAct() && !p.isBlocking) p.block();
    }

    // Dodge
    if (input.isKeyJustPressed('Space') || input.isButtonJustPressed('dodge')) {
      p.dodge(input.isKeyDown('KeyD') ? 'forward' : 'back');
    }

    // Specials
    if (input.isKeyJustPressed('KeyQ') || input.isButtonJustPressed('special')) {
      p.useSpecial(0);
      this._recordFrameData('Special 1', null);
    }
    if (input.isKeyJustPressed('KeyE')) {
      p.useSpecial(1);
      this._recordFrameData('Special 2', null);
    }
  }

  _recordFrameData(name, move) {
    if (!move || !move.frames) {
      this.lastMoveFrameData = { name, startup: '?', active: '?', recovery: '?' };
      return;
    }
    const frames = move.frames;
    let startup = 0, active = 0, recovery = 0;
    let foundHitbox = false;
    for (const f of frames) {
      const dur = f.duration || 0;
      if (f.hitbox && !foundHitbox) {
        foundHitbox = true;
        active = dur;
      } else if (!foundHitbox) {
        startup += dur;
      } else {
        recovery += dur;
      }
    }
    this.lastMoveFrameData = {
      name,
      startup: Math.round(startup) + 'ms',
      active: Math.round(active) + 'ms',
      recovery: Math.round(recovery) + 'ms',
    };
  }

  _checkHits() {
    if (this.player.activeHit && !this.player.hitThisSwing) {
      const hit = this.player.activeHit;
      const hb = hit.hitbox;
      const px = this.player.x + hb.x * this.player.facing;
      const ex = this.dummy.x;
      if (Math.abs(px - ex) < hb.w && Math.abs(hb.y) < hb.h + 20) {
        const dmg = this.dummy.takeDamage(hit.damage, hit.kb, hit.hitstun, hit.isCrit);
        this.player.hitThisSwing = true;
        this.player.activeHit = null;
        this.comboCount++;
        this.comboDamage += dmg;
        this.comboTimer = 2000;
        this.hpResetTimer = 3000;
        this.lastHitDamage = dmg;
        this.lastHitTimer = 1000;
        if (this.comboCount > this.bestCombo) this.bestCombo = this.comboCount;
        if (this.comboDamage > this.bestDamage) this.bestDamage = this.comboDamage;

        // Prevent dummy from dying
        if (this.dummy.hp <= 0) {
          this.dummy.hp = 1;
          this.dummy.setState(STATES.KNOCKDOWN);
        }

        // Effects
        this.hitFreeze = hit.kb >= 10 ? 60 : 30;
        this.screenShake.intensity = Math.min(6, hit.kb * 0.4);
        if (hit.isCrit) {
          this.screenFlash = { color: '#ffff00', alpha: 0.3 };
        }
        // Impact wave on heavy hits
        if (hit.kb >= 8) {
          const r = this.game.renderer;
          const impX = r.W / 2 + this.dummy.x * r.scale;
          const impY = r.groundY - 30 * r.scale;
          this.impactWaves.push({
            x: impX, y: impY,
            radius: 40 + hit.kb * 3,
            progress: 0,
            color: hit.isCrit ? '#ffff44' : '#ffffff',
          });
        }
      }
    }
  }

  // ── DRAWING ──

  _draw(r) {
    const W = r.W, H = r.H;
    const ctx = r.ctx;

    const sx = (Math.random() - 0.5) * this.screenShake.intensity;
    const sy = (Math.random() - 0.5) * this.screenShake.intensity;
    ctx.save();
    ctx.translate(sx, sy);

    // Background: temple
    r.drawFightBackground('temple', this.time);

    // ── Enhanced visual effects ──

    // Shadow trail during dodge
    if (this.player.isDodging && this.playerTrail.length > 1) {
      r.drawShadowTrail(this.playerTrail, this.player.color, 0.6);
    }

    // Speed lines when moving
    if (this.player.state === 'walkForward' || this.player.state === 'walkBackward') {
      const prx = this.player.getRenderX(r);
      const pry = this.player.getRenderY(r) - 30 * r.scale;
      r.drawSpeedLines(prx, pry, this.player.facing, 0.6);
    }

    // Energy aura when energy > 90%
    if (this.player.energy / this.player.maxEnergy > 0.9) {
      const prx = this.player.getRenderX(r);
      const pry = this.player.getRenderY(r) - 25 * r.scale;
      const intensity = (this.player.energy / this.player.maxEnergy - 0.9) * 10;
      r.drawEnergyAura(prx, pry, 40, '#00ccff', intensity, this.time);
    }

    // Draw fighters
    this._drawFighter(r, this.player);
    this._drawFighter(r, this.dummy);

    // Hitbox visualization
    if (this.showHitboxes && this.player.activeHit) {
      const hb = this.player.activeHit.hitbox;
      const hx = r.W / 2 + (this.player.x + hb.x * this.player.facing) * r.scale;
      const hy = r.groundY + hb.y * r.scale;
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#ff0044';
      ctx.strokeStyle = '#ff4488';
      ctx.lineWidth = 2;
      ctx.fillRect(hx - hb.w * r.scale / 2, hy - hb.h * r.scale / 2, hb.w * r.scale, hb.h * r.scale);
      ctx.strokeRect(hx - hb.w * r.scale / 2, hy - hb.h * r.scale / 2, hb.w * r.scale, hb.h * r.scale);
      ctx.restore();
    }

    // Hit effects
    for (const eff of [...this.player.hitEffects, ...this.dummy.hitEffects]) {
      const progress = eff.timer / eff.maxTime;
      r.drawHitSpark(r.W / 2 + eff.x * r.scale, r.groundY + eff.y * r.scale, eff.size, eff.color, progress);
    }

    // Impact waves
    for (const wave of this.impactWaves) {
      r.drawImpactWave(wave.x, wave.y, wave.radius, wave.progress, wave.color);
    }

    ctx.restore();
    r.drawVignette();

    // Screen flash
    if (this.screenFlash.alpha > 0.01) {
      r.drawScreenFlash(this.screenFlash.color, this.screenFlash.alpha);
    }

    // ── HUD ──
    r.drawRoundRect(10, 10, 80, 32, 4, '#150a1a', '#664488', 0.7);
    r.drawText('< BACK', 50, 26, { size: 11, color: '#aa88cc', font: 'monospace' });

    r.drawText('TRAINING MODE', W / 2, 20, {
      size: 18, color: '#4488cc', style: 'bold', font: 'monospace', shadow: '#2266aa', shadowBlur: 8,
    });

    // Dummy mode
    r.drawText(`Dummy: ${DUMMY_MODES[this.dummyMode]}  [N/T to cycle]`, W / 2, 42, {
      size: 10, color: '#668899', font: 'monospace',
    });

    // Hitbox toggle
    r.drawText(`Hitboxes: ${this.showHitboxes ? 'ON' : 'OFF'}  [H to toggle]`, W / 2, 56, {
      size: 10, color: '#668899', font: 'monospace',
    });

    // ── Combo display using enhanced drawComboText ──
    if (this.comboCount > 0 && this.comboTimer > 0) {
      r.drawComboText(W / 2, H * 0.22, this.comboCount, this.time);
      r.drawText(`${Math.floor(this.comboDamage)} DMG`, W / 2, H * 0.28, {
        size: 13, color: '#cc8844', font: 'monospace',
      });
    }

    // Per-hit damage number floating up
    if (this.lastHitTimer > 0) {
      const alpha = Math.min(1, this.lastHitTimer / 400);
      const float = (1 - this.lastHitTimer / 1000) * 20;
      const erx = this.dummy.getRenderX(r);
      const ery = this.dummy.getRenderY(r) - 60 * r.scale - float;
      r.drawText(`-${Math.floor(this.lastHitDamage)}`, erx, ery, {
        size: 14, color: '#ff6644', font: 'monospace', style: 'bold', alpha,
        shadow: '#ff0000', shadowBlur: 6,
      });
    }

    // ── Frame Data panel (left side) ──
    if (this.lastMoveFrameData) {
      const fdX = 15;
      const fdY = H * 0.5;
      r.drawRoundRect(fdX - 5, fdY - 12, 140, 80, 4, 'rgba(0,0,0,0.5)', '#334455', 0.7);
      r.drawText('FRAME DATA', fdX, fdY, {
        size: 10, color: '#6699bb', font: 'monospace', style: 'bold', align: 'left',
      });
      const fd = this.lastMoveFrameData;
      const lines = [
        `Move: ${fd.name}`,
        `Startup: ${fd.startup}`,
        `Active: ${fd.active}`,
        `Recovery: ${fd.recovery}`,
      ];
      lines.forEach((line, i) => {
        r.drawText(line, fdX, fdY + (i + 1) * 15, {
          size: 9, color: '#778899', font: 'monospace', align: 'left',
        });
      });
    }

    // ── Move list / Controls panel (right side) ──
    const panelX = W - 200;
    const panelY = 75;
    r.drawRoundRect(panelX, panelY, 190, 225, 6, 'rgba(0,0,0,0.5)', '#334455', 0.8);

    r.drawText('CONTROLS', panelX + 95, panelY + 16, { size: 12, color: '#4488cc', font: 'monospace', style: 'bold' });
    const moves = [
      'A/D - Move',
      'J - Light Attack',
      'K - Heavy Attack',
      'L - Kick',
      'U - Heavy Kick',
      'W - Jump',
      'S - Block',
      'Space - Dodge',
      'Q - Special 1',
      'E - Special 2',
      '',
      `Best Combo: ${this.bestCombo}`,
      `Best Damage: ${Math.floor(this.bestDamage)}`,
    ];
    moves.forEach((s, i) => {
      const isHeader = s.startsWith('Best');
      r.drawText(s, panelX + 12, panelY + 34 + i * 14, {
        size: 9, color: isHeader ? '#ccaa55' : '#8899aa', font: 'monospace', align: 'left',
      });
    });

    // Player energy bar
    r.drawBar(15, H - 30, 120, 8, this.player.energy / this.player.maxEnergy, '#ffaa00', 'rgba(0,0,0,0.3)');
    r.drawText('Energy', 75, H - 20, { size: 8, color: '#887744', font: 'monospace' });

    // Dummy HP indicator
    const dummyHpPct = this.dummy.hp / this.dummy.maxHp;
    r.drawBar(W - 135, H - 30, 120, 8, dummyHpPct, '#888888', 'rgba(0,0,0,0.3)');
    r.drawText('Dummy HP', W - 75, H - 20, { size: 8, color: '#667788', font: 'monospace' });

    // Controls hint
    r.drawText('ESC: Menu', W / 2, H - 10, {
      size: 8, color: '#445566', font: 'monospace',
    });

    // Touch controls
    this.controls.resize();
    this.controls.draw();
  }

  _drawFighter(r, fighter) {
    const rx = fighter.getRenderX(r);
    const ry = fighter.getRenderY(r);

    if (fighter.invulnFrames > 0 && Math.sin(this.time * 0.02) > 0) return;

    // Parry flash if available
    if (fighter.parryFlash > 0) {
      const ctx = r.ctx;
      ctx.save();
      ctx.globalAlpha = fighter.parryFlash / 200;
      r.drawSkeleton(fighter.skeleton, rx, ry, fighter.facing, '#ffffff', '#ffffff', fighter.bodyScale);
      ctx.restore();
    }

    r.drawSkeleton(
      fighter.skeleton, rx, ry,
      fighter.facing, fighter.color, fighter.weaponGlow, fighter.bodyScale,
      fighter.features || {},
    );

    // Airborne shadow
    if (fighter.airborne && fighter.airY < -5) {
      const ctx = r.ctx;
      const shadowAlpha = Math.max(0.05, 0.3 + fighter.airY * 0.002);
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
      ctx.beginPath();
      const groundRx = r.W / 2 + fighter.x * r.scale;
      const groundRy = r.groundY;
      const shadowW = 20 * r.scale * (1 + fighter.airY * 0.003);
      ctx.ellipse(groundRx, groundRy, Math.max(4, shadowW), 3 * r.scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
