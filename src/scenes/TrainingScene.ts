// ── Training Scene — Practice Mode ──────────────────────────────
// Non-attacking dummy, combo counter, move list, frame data, hitbox toggle
// Uses enhanced visual effects from Renderer.js

import Fighter, { STATES } from '../fighter/Fighter.js';
import TouchControls from '../ui/TouchControls.js';
import { loadSave } from '../core/Save.js';
import { getItemById, getEquipmentStats, WEAPONS } from '../data/Equipment.js';
import { getSkillBonuses } from '../data/Skills.js';
import { SKINS, getSkinById, applySkinStats } from '../data/Skins.js';

const DUMMY_MODES = ['Stand', 'Block', 'Random'];

export default class TrainingScene {
  game: any;
  time: number;
  skinIdx: number;
  weaponIdx: number;
  weaponKeys: string[];
  player!: Fighter;
  dummy!: Fighter;
  controls: TouchControls;
  dummyMode: number;
  comboCount: number;
  comboDamage: number;
  comboTimer: number;
  bestCombo: number;
  bestDamage: number;
  lastHitDamage: number;
  lastHitTimer: number;
  showHitboxes: boolean;
  hpResetTimer: number;
  lastMoveFrameData: { name: string; startup: string; active: string; recovery: string } | null;
  screenShake: { intensity: number };
  screenFlash: { color: string; alpha: number };
  hitFreeze: number;
  impactWaves: any[];
  playerTrail: any[];
  dummyTrail: any[];
  particles!: any[];

  constructor(game: any) {
    this.game = game;
    this.time = 0;

    // Loadout picker state — overrides save's selection just for this scene.
    const save = loadSave();
    this.skinIdx = Math.max(0, SKINS.findIndex(s => s.id === (save.selectedSkin || save.selectedCharacter || 'ronin')));
    const weaponKeys = Object.keys(WEAPONS);
    this.weaponIdx = Math.max(0, weaponKeys.indexOf(save.equipped.weapon || 'fists'));
    this.weaponKeys = weaponKeys;

    this._setupFighters();
    this.controls = new TouchControls(game);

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
    // Training overrides: use the picker's current selection, not the save.
    const equippedOverride = { ...save.equipped, weapon: this.weaponKeys ? this.weaponKeys[this.weaponIdx] : save.equipped.weapon };
    const equipStats = getEquipmentStats(equippedOverride);
    const skillBonuses = getSkillBonuses(save.skills);
    const weapon = (getItemById as any)(equippedOverride.weapon);
    const skin = this.skinIdx != null ? SKINS[this.skinIdx] : getSkinById(save.selectedSkin || save.selectedCharacter || 'ronin');
    const skinStats = applySkinStats(skin);

    const baseHp = skinStats.maxHp + save.stats.vitality * 3 + equipStats.hp;
    const baseAtk = skinStats.attack + save.stats.strength * 0.8 + equipStats.attack;
    const baseDef = skinStats.defense + save.stats.vitality * 0.2 + equipStats.defense;
    const baseSpd = skinStats.speed + save.stats.agility * 1.5 + equipStats.speed;
    const baseCrit = skinStats.critChance + save.stats.agility * 0.002 + equipStats.critChance + skillBonuses.critChance;
    const baseEnergy = 100 + save.stats.chi * 2 + equipStats.energy + skillBonuses.energy;
    const baseEnergyRegen = skinStats.energyRegen + save.stats.chi * 0.3 + (equipStats.energyRegen || 0);

    const useEquipWeapon = weapon && (weapon as any).id !== 'fists';

    this.player = new Fighter({
      name: skin.name, isPlayer: true, facing: 1, x: -100,
      maxHp: Math.floor(baseHp * (1 + skillBonuses.defenseMult)),
      maxEnergy: Math.floor(baseEnergy),
      attack: Math.floor(baseAtk * (1 + skillBonuses.attackMult)),
      defense: Math.floor(baseDef * (1 + skillBonuses.defenseMult)),
      speed: Math.floor(baseSpd),
      critChance: baseCrit,
      energyRegen: baseEnergyRegen * (1 + skillBonuses.energyRegenMult),
      weaponType: useEquipWeapon ? (weapon as any).type : skin.weaponType,
      weapon: useEquipWeapon ? (weapon as any).weapon : skin.weapon,
      weaponGlow: useEquipWeapon ? (weapon as any).glow : skin.weaponGlow,
      eyeColor: skin.eyeColor, color: skin.color,
      bodyScale: skin.bodyScale,
      features: skin.features || null,
      specials: save.activeSkills.length > 0 ? save.activeSkills : skin.specials,
      skillEvolutions: (save as any).skillEvolutions,
      skillBonuses: skillBonuses,
      elements: equipStats.elements,
      traits: equipStats.traits,
      pet: equipStats.pet,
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

    this.controls.setSpecials(this.player.specials);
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
    this._checkHits(r);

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

    // Update particles
    if (this.particles === undefined) this.particles = [];
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * (dt / 1000);
      p.y += p.vy * (dt / 1000);
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // Track position trails for shadow trail
    const pRx = this.player.getRenderX(r);
    const pRy = this.player.getRenderY(r);
    this.playerTrail.push({ x: pRx, y: pRy });
    if (this.playerTrail.length > 5) this.playerTrail.shift();

    // Decay effects
    this.screenShake.intensity *= 0.9;
    (this.screenShake as any).x = ((this.screenShake as any).x || 0) * 0.8;
    (this.screenShake as any).y = ((this.screenShake as any).y || 0) * 0.8;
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
    if (input.consumeTapInRegion(10, 10, 80, 32)) {
      this.game.audio.play('menuSelect');
      this.game.changeScene('menu'); return;
    }

    // Loadout picker taps (positions match the draw-side buttons below).
    this._handleLoadoutPicker(input, r);

    // ── Draw ──
    this._draw(r);
  }

  _handleLoadoutPicker(input, r) {
    const W = r.W;
    const rowY = 58;
    const btnH = 22;

    // Skin cycle
    if (input.consumeTapInRegion(W/2 - 160, rowY, 18, btnH)) this._cycleSkin(-1);
    if (input.consumeTapInRegion(W/2 - 40, rowY, 18, btnH)) this._cycleSkin(1);
    // Weapon cycle
    if (input.consumeTapInRegion(W/2 + 20, rowY, 18, btnH)) this._cycleWeapon(-1);
    if (input.consumeTapInRegion(W/2 + 140, rowY, 18, btnH)) this._cycleWeapon(1);
  }

  _cycleSkin(dir) {
    this.skinIdx = (this.skinIdx + dir + SKINS.length) % SKINS.length;
    this._setupFighters();
    this.game.audio.play('menuSelect');
  }

  _cycleWeapon(dir) {
    const n = this.weaponKeys.length;
    this.weaponIdx = (this.weaponIdx + dir + n) % n;
    this._setupFighters();
    this.game.audio.play('menuSelect');
  }

  _handleInput(dt, input) {
    const p = this.player;
    const canAct = p.canAct();

    // Check Input Buffer for priority actions (via action layer)
    if (canAct) {
      if (input.consumeAction('jump') || input.consumeBuffer('ArrowUp') || input.consumeBuffer('button_jump')) {
        p.jump();
      }
      if (input.consumeAction('light') || input.consumeBuffer('button_light')) {
        p.attackLight();
        this._recordFrameData('Light Attack', (p as any).moveSet.light);
      }
      if (input.consumeAction('heavy') || input.consumeBuffer('button_heavy')) {
        p.attackHeavy();
        this._recordFrameData('Heavy Attack', (p as any).moveSet.heavy);
      }
      if (input.consumeAction('kick') || input.consumeBuffer('button_kick')) {
        const forward = p.facing === 1 ? (input.isActionDown('moveRight') || input.isKeyDown('ArrowRight')) : (input.isActionDown('moveLeft') || input.isKeyDown('ArrowLeft'));
        if (forward && Math.abs(p.x - this.dummy.x) < 50 && !p.airborne) {
          p.grabThrow(this.dummy);
          this._recordFrameData('Grab Throw', null);
        } else {
          p.attackKick();
          this._recordFrameData('Kick', (p as any).moveSet.kick);
        }
      }
      if (input.consumeAction('special1') || input.consumeBuffer('button_special1')) {
        p.useSpecial(0);
        this._recordFrameData('Special 1', null);
      }
      if (input.consumeAction('special2') || input.consumeBuffer('button_special2')) {
        p.useSpecial(1);
        this._recordFrameData('Special 2', null);
      }
      if (input.consumeAction('special3') || input.consumeBuffer('button_special3')) {
        p.useSpecial(2);
        this._recordFrameData('Special 3', null);
      }
      if (input.consumeAction('dodge') || input.consumeBuffer('button_dodge')) {
        p.dodge(input.isActionDown('moveRight') ? 'forward' : 'back');
      }
    }

    let moving = false;
    if (input.isActionDown('moveRight') || input.isKeyDown('ArrowRight') || input.isButtonPressed('right')) {
      if (p.facing === 1) p.moveForward(dt); else p.moveBackward(dt); moving = true;
    } else if (input.isActionDown('moveLeft') || input.isKeyDown('ArrowLeft') || input.isButtonPressed('left')) {
      if (p.facing === -1) p.moveForward(dt); else p.moveBackward(dt); moving = true;
    }
    if (!moving && (p.state === 'walkForward' || p.state === 'walkBackward')) p.stopMoving();

    // Block (ground only)
    if (input.isActionDown('block') || input.isKeyDown('ArrowDown') || input.isButtonPressed('block')) {
      if (!p.airborne && p.canAct() && !p.isBlocking) p.block();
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

  _checkHits(r) {
    if (this.player.activeHit && !this.player.hitThisSwing) {
      const hit = this.player.activeHit;
      const hb = hit.hitbox;
      const px = this.player.x + hb.x * this.player.facing;
      const py = hb.y + (this.player.airY || 0);
      const ex = this.dummy.x;
      const ey = this.dummy.airY || 0;

      if (Math.abs(px - ex) < hb.w && Math.abs(py - ey) < hb.h + 20) {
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
        this.hitFreeze = hit.isCounterBurst ? 110 : hit.isUltimate ? 140 : hit.kb >= 10 ? 60 : 30;
        this.screenShake.intensity = Math.min(6, hit.kb * 0.4);
        (this.screenShake as any).x = this.player.facing;
        (this.screenShake as any).y = this.dummy.airborne ? -0.35 : -0.15;
        if (hit.isCrit) {
          this.screenFlash = { color: '#ffff00', alpha: 0.3 };
        }
        if (hit.isCounter || (this.dummy as any).lastHitMeta?.counterHit) {
          this.screenFlash = { color: '#00ddff', alpha: 0.22 };
        }
        if ((this.dummy as any).lastHitMeta?.wallBounce) this.game.audio.play('wallBounce');
        
        // Spawn particles on hit
        this._spawnParticles(px * r.scale + r.W / 2, r.groundY + py * r.scale - 30 * r.scale, hit.isCrit ? '#ffaa00' : '#ffffff', 8);

        // Impact wave on heavy hits
        if (hit.kb >= 8) {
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

  _spawnParticles(x, y, color, count) {
    if (!this.particles) this.particles = [];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 120;
      this.particles.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        size: 1 + Math.random() * 2, color, alpha: 1, life: 350 + Math.random() * 200
      });
    }
  }

  // ── DRAWING ──

  _draw(r) {
    const W = r.W, H = r.H;

    const sx = (Math.random() - 0.5) * this.screenShake.intensity + (((this.screenShake as any).x || 0) * this.screenShake.intensity * 0.35);
    const sy = (Math.random() - 0.5) * this.screenShake.intensity + (((this.screenShake as any).y || 0) * this.screenShake.intensity * 0.2);
    r.save();
    r.translate(sx, sy);

    // Background: temple
    r.drawFightBackground('temple', this.time);

    // Particles
    r.drawParticles(this.particles || []);

    // ── Enhanced visual effects ──

    // Draw fighters
    this._drawFighter(r, this.player);
    if ((this.player as any).pet) r.drawPet(this.player.getRenderX(r), this.player.getRenderY(r), this.player.facing, (this.player as any).pet.color || '#fff', this.time);
    this._drawFighter(r, this.dummy);

    // Hitbox visualization
    if (this.showHitboxes && this.player.activeHit) {
      const hb = this.player.activeHit.hitbox;
      const hx = r.W / 2 + (this.player.x + hb.x * this.player.facing) * r.scale;
      const hy = r.groundY + hb.y * r.scale;
      r.drawRect(hx - hb.w * r.scale / 2, hy - hb.h * r.scale / 2, hb.w * r.scale, hb.h * r.scale, '#ff0044', 0.35);
      r.strokeRect(hx - hb.w * r.scale / 2, hy - hb.h * r.scale / 2, hb.w * r.scale, hb.h * r.scale, '#ff4488', 2);
    }

    // Hit effects
    for (const eff of [...this.player.hitEffects, ...this.dummy.hitEffects]) {
      const progress = eff.timer / eff.maxTime;
      // Removed missing drawHitSpark
    }

    // Impact waves
    for (const wave of this.impactWaves) {
      r.drawImpactWave(wave.x, wave.y, wave.radius, wave.progress, wave.color);
    }

    r.restore();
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
    r.drawText(`Hitboxes: ${this.showHitboxes ? 'ON' : 'OFF'}  [H to toggle]`, W / 2, 44, {
      size: 9, color: '#668899', font: 'monospace',
    });

    // ── Loadout picker bar ──
    const rowY = 58, btnH = 22;
    const skin = SKINS[this.skinIdx];
    const weaponKey = this.weaponKeys[this.weaponIdx];
    const weaponItem = WEAPONS[weaponKey];
    r.drawRoundRect(W/2 - 160, rowY, 18, btnH, 3, '#222', '#4488cc', 0.9);
    r.drawText('<', W/2 - 151, rowY + 11, { size: 12, color: '#88aadd' });
    r.drawText(skin?.name || '?', W/2 - 100, rowY + 11, { size: 10, color: '#ccddee', font: 'monospace' });
    r.drawRoundRect(W/2 - 40, rowY, 18, btnH, 3, '#222', '#4488cc', 0.9);
    r.drawText('>', W/2 - 31, rowY + 11, { size: 12, color: '#88aadd' });

    r.drawRoundRect(W/2 + 20, rowY, 18, btnH, 3, '#222', '#cc8844', 0.9);
    r.drawText('<', W/2 + 29, rowY + 11, { size: 12, color: '#ddaa88' });
    r.drawText(weaponItem?.name || weaponKey || 'fists', W/2 + 80, rowY + 11, { size: 10, color: '#eeccaa', font: 'monospace' });
    r.drawRoundRect(W/2 + 140, rowY, 18, btnH, 3, '#222', '#cc8844', 0.9);
    r.drawText('>', W/2 + 149, rowY + 11, { size: 12, color: '#ddaa88' });

    // ── Combo display ──
    if (this.comboCount > 0 && this.comboTimer > 0) {
      r.drawText(`${this.comboCount} HIT COMBO`, W / 2, H * 0.22, { size: 24, color: '#ffaa00' });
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
    this.controls.draw(r);
  }

  _drawFighter(r, fighter) {
    const rx = fighter.getRenderX(r);
    const ry = fighter.getRenderY(r);

    if (fighter.invulnFrames > 0 && Math.sin(this.time * 0.02) > 0) return;

    // Parry flash if available
    if (fighter.parryFlash > 0) {
      r.save();
      r.setGlobalAlpha(fighter.parryFlash / 200);
      r.drawSkeleton(fighter.skeleton, rx, ry, fighter.facing, '#ffffff', '#ffffff', (fighter as any).bodyScale);
      r.restore();
    }

    r.drawSkeleton(
      fighter.skeleton, rx, ry,
      fighter.facing, (fighter as any).color, (fighter as any).weaponGlow, (fighter as any).bodyScale,
      (fighter as any).features || {},
    );

    // Airborne shadow
    if (fighter.airborne && fighter.airY < -5) {
      const shadowAlpha = Math.max(0.05, 0.3 + fighter.airY * 0.002);
      const groundRx = r.W / 2 + fighter.x * r.scale;
      const groundRy = r.groundY;
      const shadowW = 20 * r.scale * (1 + fighter.airY * 0.003);
      r.drawEllipse(groundRx, groundRy, Math.max(4, shadowW), 3 * r.scale, 'rgba(0,0,0,1)', shadowAlpha);
    }
  }
}
