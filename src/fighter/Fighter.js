// ── Fighter Entity ──────────────────────────────────────────────
// Handles state machine, combat logic, stats, and animation for both
// player and AI fighters.

import Skeleton from './Skeleton.js';
import * as Moves from './Moves.js';

const STATES = {
  IDLE: 'idle',
  WALK_F: 'walkForward',
  WALK_B: 'walkBackward',
  ATTACK: 'attack',
  BLOCK: 'block',
  DODGE: 'dodge',
  HIT: 'hit',
  KNOCKDOWN: 'knockdown',
  SPECIAL: 'special',
  DEAD: 'dead',
  PARRY_STUN: 'parryStun',
  GRAB: 'grab',
  THROW: 'throw',
  CHARGE: 'charge',
};

export default class Fighter {
  constructor(config) {
    this.name = config.name || 'Fighter';
    this.isPlayer = config.isPlayer || false;
    this.facing = config.facing || 1; // 1 = right, -1 = left

    // Position (world X relative to arena center)
    this.x = config.x || 0;
    this.y = 0;

    // Stats
    this.maxHp = config.maxHp || 100;
    this.hp = this.maxHp;
    this.maxEnergy = config.maxEnergy || 100;
    this.energy = this.maxEnergy;
    this.attack = config.attack || 10;
    this.defense = config.defense || 5;
    this.speed = config.speed || 150;
    this.critChance = config.critChance || 0.05;
    this.energyRegen = config.energyRegen || 8; // per second

    // Skeleton
    this.skeleton = new Skeleton();
    this.skeleton.weapon = config.weapon || null;

    // Move set (based on weapon type)
    this.weaponType = config.weaponType || 'fists';
    this.moveSet = Moves.MOVE_SETS[this.weaponType] || Moves.MOVE_SETS.fists;
    this.specials = config.specials || []; // Array of special move keys

    // State
    this.state = STATES.IDLE;
    this.stateTimer = 0;
    this.hitstun = 0;
    this.blockstun = 0;
    this.invulnFrames = 0;
    this.canCancel = false;   // Can cancel current attack into another
    this.comboCount = 0;
    this.comboTimer = 0;
    this.lastAttack = null;

    // Knockback velocity
    this.velX = 0;

    // Visual
    this.color = config.color || '#0a0a0a';
    this.eyeColor = config.eyeColor || '#ff4400';
    this.weaponGlow = config.weaponGlow || null;
    this.bodyScale = config.bodyScale || 1;
    this.features = config.features || null; // Visual features (helmet, cape, aura, etc.)
    this.passive = config.passive || null;   // Passive ability from skin

    // Effects
    this.hitEffects = [];    // [{x, y, size, color, timer, maxTime}]
    this.slashTrails = [];   // [{points, color, alpha}]

    // Flags
    this.hitThisSwing = false;
    this.isBlocking = false;
    this.isDodging = false;

    // Parry system
    this.parryWindow = 0;       // ms remaining in parry window
    this.parryFlash = 0;        // ms remaining for white flash visual

    // Counter-attack after parry
    this.counterWindow = 0;     // ms remaining to perform a counter-attack
    this.isCounterAttack = false; // flag for visual effects on current hit

    // Grab/Throw system
    this.grabStartup = 0;       // ms remaining in grab startup
    this.grabActive = 0;        // ms remaining in grab active window
    this.grabTechWindow = 0;    // ms remaining for opponent to tech the grab
    this.isBeingGrabbed = false; // true when caught in a grab
    this.grabbedBy = null;       // reference to the fighter grabbing us

    // Charged attack system
    this.isCharging = false;
    this.chargeTime = 0;        // ms spent charging
    this.chargeLevel = 0;       // 0 = not charging, 1-3 = charge level
    this.chargeGlow = 0;        // visual glow intensity

    // Aerial / Jump system
    this.airborne = false;
    this.jumpVelY = 0;          // vertical velocity (negative = going up)
    this.airY = 0;              // height above ground (negative = in air)

    // Juggle system
    this.juggled = false;
    this.juggleHits = 0;        // number of hits taken while juggled
    this.juggleMaxHits = 3;     // juggle ends after this many hits

    // Round tracking
    this.roundWins = 0;
  }

  // ── STATE MANAGEMENT ──

  setState(newState) {
    this.state = newState;
    this.stateTimer = 0;
  }

  canAct() {
    return this.state === STATES.IDLE ||
           this.state === STATES.WALK_F ||
           this.state === STATES.WALK_B;
  }

  isInHitstun() {
    return this.state === STATES.HIT || this.state === STATES.KNOCKDOWN;
  }

  isAttacking() {
    return this.state === STATES.ATTACK || this.state === STATES.SPECIAL;
  }

  isGrabbing() {
    return this.state === STATES.GRAB || this.state === STATES.THROW;
  }

  // ── ACTIONS ──

  moveForward(dt) {
    if (!this.canAct()) return;
    this.x += this.speed * this.facing * (dt / 1000);
    if (this.state !== STATES.WALK_F) {
      this.setState(STATES.WALK_F);
      this.skeleton.play(Moves.WALK_FORWARD);
    }
  }

  moveBackward(dt) {
    if (!this.canAct()) return;
    this.x -= this.speed * this.facing * (dt / 1000) * 0.7;
    if (this.state !== STATES.WALK_B) {
      this.setState(STATES.WALK_B);
      this.skeleton.play(Moves.WALK_BACKWARD);
    }
  }

  stopMoving() {
    if (this.state === STATES.WALK_F || this.state === STATES.WALK_B) {
      this.setState(STATES.IDLE);
      this.skeleton.play(Moves.IDLE);
    }
  }

  attackLight() {
    if (!this.canAct() && !(this.isAttacking() && this.canCancel)) return;
    this._doAttack(this.moveSet.light);
  }

  attackHeavy() {
    if (!this.canAct() && !(this.isAttacking() && this.canCancel)) return;
    this._doAttack(this.moveSet.heavy);
  }

  attackKick() {
    if (!this.canAct() && !(this.isAttacking() && this.canCancel)) return;
    this._doAttack(this.moveSet.kick);
  }

  attackHeavyKick() {
    if (!this.canAct() && !(this.isAttacking() && this.canCancel)) return;
    this._doAttack(this.moveSet.heavyKick);
  }

  attackUp() {
    if (!this.canAct()) return;
    this._doAttack(this.moveSet.up);
  }

  useSpecial(index) {
    if (!this.canAct()) return;
    const key = this.specials[index];
    if (!key) return;
    const move = Moves.SPECIAL_MOVES[key];
    if (!move) return;
    if (this.energy < (move.energyCost || 0)) return;
    this.energy -= move.energyCost || 0;
    this.setState(STATES.SPECIAL);
    this.hitThisSwing = false;
    this.skeleton.play(move,
      () => { this.setState(STATES.IDLE); },
      (hitbox, damage, kb, hitstun) => {
        if (!this.hitThisSwing) {
          this.activeHit = { hitbox, damage: damage + this.attack * 0.5, kb, hitstun };
        }
      }
    );
  }

  block() {
    if (!this.canAct()) return;
    this.setState(STATES.BLOCK);
    this.isBlocking = true;
    this.parryWindow = 100; // 100ms parry window from when block starts
    this.skeleton.play(Moves.DEFENSE_MOVES.block, () => {
      this.isBlocking = false;
      this.setState(STATES.IDLE);
    });
  }

  dodge(direction = 'back') {
    if (!this.canAct()) return;
    const move = direction === 'forward' ? Moves.DEFENSE_MOVES.dodgeForward : Moves.DEFENSE_MOVES.dodgeBack;
    this.setState(STATES.DODGE);
    this.isDodging = true;
    this.invulnFrames = 250;
    this.skeleton.play(move, () => {
      this.isDodging = false;
      this.setState(STATES.IDLE);
    });
    const dodgeDist = direction === 'forward' ? 80 : -80;
    this.velX = dodgeDist * this.facing;
  }

  // ── PARRY ──

  parry() {
    // Called when a successful parry is detected in takeDamage
    this.parryFlash = 200;  // white flash duration
    this.counterWindow = 500; // 500ms window for counter-attack
    this._soundCallback?.('parry');
    // Bright white flash effect
    this.hitEffects.push({
      x: this.x + this.facing * 20,
      y: -40,
      size: 35,
      color: '#ffffff',
      timer: 0,
      maxTime: 250,
    });
  }

  // ── GRAB / THROW ──

  grab(enemy) {
    if (!this.canAct()) return;
    // Can't grab an enemy that's blocking, in hitstun, or already being grabbed
    if (enemy.isBlocking || enemy.isInHitstun() || enemy.isBeingGrabbed) return;
    // Must be close enough
    const dist = Math.abs(this.x - enemy.x);
    if (dist > 40) {
      // Whiff — too far
      this.setState(STATES.GRAB);
      this.skeleton.play(Moves.GRAB_WHIFF, () => {
        this.setState(STATES.IDLE);
      });
      return;
    }
    // Start grab with 150ms startup
    this.setState(STATES.GRAB);
    this.grabStartup = 150;
    this._grabTarget = enemy;
    this.skeleton.play(Moves.GRAB_REACH);
  }

  _executeGrab() {
    const enemy = this._grabTarget;
    if (!enemy || enemy.isInHitstun() || enemy.state === STATES.DEAD) {
      // Target escaped during startup
      this.skeleton.play(Moves.GRAB_WHIFF, () => {
        this.setState(STATES.IDLE);
      });
      return;
    }
    // Check if enemy is attacking — grab loses to attacks
    if (enemy.isAttacking()) {
      this.setState(STATES.IDLE);
      this._grabTarget = null;
      return;
    }
    // Grab connects — give opponent tech window
    this.grabActive = 100;
    enemy.isBeingGrabbed = true;
    enemy.grabbedBy = this;
    enemy.grabTechWindow = 200;
  }

  _doThrow(enemy) {
    this.setState(STATES.THROW);
    enemy.isBeingGrabbed = false;
    enemy.grabbedBy = null;
    enemy.grabTechWindow = 0;
    this.skeleton.play(Moves.GRAB_THROW, () => {
      this.setState(STATES.IDLE);
      this._grabTarget = null;
    });
    // Deal throw damage: 15 damage + high knockback (20)
    const throwDmg = 15 + this.attack * 0.3;
    enemy.takeDamage(throwDmg, 20, 400, false, this);
    this._soundCallback?.('heavySlash');
  }

  techGrab() {
    // Break out of grab
    if (!this.isBeingGrabbed || !this.grabbedBy) return;
    const grabber = this.grabbedBy;
    // Both play tech animation and push apart
    this.isBeingGrabbed = false;
    this.grabbedBy = null;
    this.grabTechWindow = 0;
    grabber._grabTarget = null;
    grabber.grabActive = 0;
    grabber.grabStartup = 0;
    // Push apart
    this.velX = -this.facing * 8;
    grabber.velX = -grabber.facing * 8;
    this.setState(STATES.IDLE);
    grabber.setState(STATES.IDLE);
    this.skeleton.play(Moves.GRAB_TECH, () => {
      this.setState(STATES.IDLE);
    });
    grabber.skeleton.play(Moves.GRAB_TECH, () => {
      grabber.setState(STATES.IDLE);
    });
    this._soundCallback?.('parry');
    // Tech effect
    this.hitEffects.push({
      x: this.x + this.facing * 15,
      y: -40,
      size: 25,
      color: '#66ffaa',
      timer: 0,
      maxTime: 250,
    });
  }

  // ── CHARGED ATTACKS ──

  chargeAttack() {
    if (!this.canAct()) return;
    this.setState(STATES.CHARGE);
    this.isCharging = true;
    this.chargeTime = 0;
    this.chargeLevel = 0;
    this.skeleton.play(Moves.CHARGE_HOLD);
  }

  releaseCharge() {
    if (!this.isCharging) return;
    // Determine charge level
    let level;
    if (this.chargeTime >= 1000) {
      level = 3;
    } else if (this.chargeTime >= 500) {
      level = 2;
    } else {
      level = 1;
    }
    this.chargeLevel = level;
    this.isCharging = false;
    this.chargeTime = 0;

    // Pick the release animation and calculate damage
    let move;
    if (level === 3) {
      move = Moves.CHARGE_RELEASE_3;
    } else if (level === 2) {
      move = Moves.CHARGE_RELEASE_2;
    } else {
      move = Moves.CHARGE_RELEASE_1;
    }

    this.setState(STATES.ATTACK);
    this.hitThisSwing = false;
    this.canCancel = false;

    const baseDmg = this.moveSet.heavy?.frames?.[1]?.damage || 18;
    const dmgMult = level === 3 ? 2.0 : level === 2 ? 1.5 : 1.0;
    const kbMult = level === 3 ? 2.5 : level === 2 ? 1.5 : 1.0;

    this.skeleton.play(move,
      () => {
        this.setState(STATES.IDLE);
        this.activeHit = null;
        this.chargeLevel = 0;
        this.chargeGlow = 0;
      },
      (hitbox, damage, kb, hitstun) => {
        if (!this.hitThisSwing) {
          const isCrit = Math.random() < this.critChance;
          const finalDmg = (damage + this.attack * 0.3) * dmgMult * (isCrit ? 1.5 : 1);
          const finalKb = kb * kbMult;
          this.activeHit = {
            hitbox,
            damage: finalDmg,
            kb: finalKb,
            hitstun,
            isCrit,
            armorBreak: level === 3,   // Level 3 ignores block
            chargeLevel: level,
          };
          this.canCancel = true;
        }
      }
    );

    this._soundCallback?.(level >= 2 ? 'special' : 'heavySlash');
  }

  // ── JUMP / AERIAL ──

  jump() {
    if (!this.canAct() || this.airborne) return;
    this.airborne = true;
    this.jumpVelY = -300;
    this.airY = 0;
  }

  jumpAttack() {
    if (!this.airborne) return;
    if (this.isAttacking()) return;
    this._doAttack(Moves.JUMP_KICK);
  }

  diveAttack() {
    if (!this.airborne) return;
    if (this.isAttacking()) return;
    this._doAttack(Moves.DIVE_ATTACK);
    // Accelerate downward for the dive
    this.jumpVelY = 200;
  }

  // ── INTERNAL ATTACK ──

  _doAttack(move) {
    if (!move) return;
    this.setState(STATES.ATTACK);
    this.hitThisSwing = false;
    this.canCancel = false;

    // Check if this is a counter-attack (attacking during counter window after parry)
    const isCounter = this.counterWindow > 0;
    if (isCounter) {
      this.isCounterAttack = true;
      this.counterWindow = 0; // consume the window
    } else {
      this.isCounterAttack = false;
    }

    // Track combo
    if (this.comboTimer > 0 && this.lastAttack !== move.name) {
      this.comboCount++;
    } else if (this.comboTimer <= 0) {
      this.comboCount = 1;
    }
    this.comboTimer = 800;
    this.lastAttack = move.name;

    // Combo damage bonus
    const comboMult = 1 + (this.comboCount - 1) * 0.1;
    // Counter damage multiplier
    const counterMult = isCounter ? 2.0 : 1.0;
    const counterKbMult = isCounter ? 1.5 : 1.0;

    this.skeleton.play(move,
      () => {
        // Animation complete
        this.setState(STATES.IDLE);
        this.activeHit = null;
        this.isCounterAttack = false;
      },
      (hitbox, damage, kb, hitstun) => {
        if (!this.hitThisSwing) {
          const isCrit = Math.random() < this.critChance;
          let finalDamage = (damage + this.attack * 0.3) * comboMult * counterMult * (isCrit ? 1.5 : 1);
          let finalKb = kb * counterKbMult;
          let armorBreak = false;

          // Apply passive modifiers
          if (this.passive) {
            switch (this.passive.id) {
              case 'burn_on_hit': finalDamage += 3; break;
              case 'backstab': if (this.comboCount <= 1) finalDamage *= 2; break;
              case 'execute': // target hp check happens at damage time; approximate with bonus flag
                this._executePassive = true; break;
              case 'rage': finalDamage *= 1 + (1 - this.hp / this.maxHp) * 0.5; break;
              case 'combo_master': finalDamage *= 1 + (this.comboCount - 1) * 0.05; break;
              case 'fire_breath': if (this.state === STATES.SPECIAL) finalDamage *= 1.5; break;
              case 'heavy_hits': finalKb *= 1.5; break;
              case 'guard_break': armorBreak = true; break;
              case 'breathing': if (this.hp / this.maxHp < 0.5) finalDamage *= 1.3; break;
            }
          }

          this.activeHit = {
            hitbox, damage: finalDamage, kb: finalKb, hitstun, isCrit,
            isCounter: isCounter, armorBreak,
          };
          // Allow cancel after hit connects (combo window)
          this.canCancel = true;
        }
      }
    );

    // Play sound
    if (move.sound) {
      this._soundCallback?.(isCounter ? 'special' : move.sound);
    }
  }

  // ── TAKE DAMAGE ──

  takeDamage(damage, knockback, hitstun, isCrit = false, attacker = null, armorBreak = false) {
    if (this.invulnFrames > 0) return 0;

    // ── ARMOR BREAK (level 3 charge) — skip block entirely ──
    if (armorBreak && this.isBlocking) {
      this.isBlocking = false;
      this.blockstun = 0;
      // Flash to indicate block was broken
      this.hitEffects.push({
        x: this.x + this.facing * 20,
        y: -40,
        size: 30,
        color: '#ff00ff',
        timer: 0,
        maxTime: 300,
      });
    }

    // ── PARRY CHECK ──
    // If blocking and within parry window, trigger parry
    if (this.isBlocking && this.parryWindow > 0) {
      this.parry();
      // Stun the attacker
      if (attacker) {
        attacker.setState(STATES.PARRY_STUN);
        attacker.hitstun = 400;
        attacker.hitThisSwing = true;
        attacker.activeHit = null;
        attacker.skeleton.play(Moves.REACTION_ANIMS.parryStun, () => {
          attacker.setState(STATES.IDLE);
        });
      }
      return 0; // No damage on parry
    }

    // Blocking reduces damage
    if (this.isBlocking) {
      const chip = damage * 0.2;
      const reducedChip = Math.max(1, chip - this.defense * 0.3);
      this.hp -= reducedChip;
      this.blockstun = 200;
      this.velX = -this.facing * knockback * 0.3;
      this._soundCallback?.('block');
      // Small block effect
      this.hitEffects.push({
        x: this.x + this.facing * 30,
        y: -40,
        size: 15,
        color: '#66aaff',
        timer: 0,
        maxTime: 200,
      });
      return reducedChip;
    }

    // ── JUGGLE DAMAGE SCALING ──
    let juggleMult = 1;
    if (this.juggled) {
      juggleMult = 0.8; // 80% damage while juggled
      this.juggleHits++;
    }

    // Calculate actual damage
    let reduced = Math.max(1, (damage - this.defense * 0.2) * juggleMult);

    // Execute passive: attacker deals bonus damage to low-HP targets
    if (attacker && attacker.passive && attacker.passive.id === 'execute' && this.hp / this.maxHp < 0.3) {
      reduced *= 1.3;
    }

    // Apply defensive passive modifiers
    if (this.passive) {
      switch (this.passive.id) {
        case 'damage_reduction': reduced *= 0.85; break;
        case 'dodge_chance': if (Math.random() < 0.1) return 0;  break;
        case 'super_armor': if (knockback < 5) knockback = 0; break;
        case 'armor_up':
          this._armorStacks = Math.min(5, (this._armorStacks || 0) + 1);
          reduced *= (1 - this._armorStacks * 0.05);
          break;
        case 'thorns': if (attacker) attacker.hp -= reduced * 0.1; break;
        case 'dimension_shift': if (Math.random() < 0.2) return 0;  break;
        case 'auto_dodge': if (this.hp / this.maxHp < 0.2 && Math.random() < 0.4) return 0;  break;
        case 'breathing': if (this.hp / this.maxHp < 0.5) { reduced *= 0.85; } break;
      }
    }

    // Apply death mark (stacking vulnerability from attacker)
    if (this._deathMark > 0) {
      reduced *= (1 + this._deathMark);
    }

    // Apply weaken stacks (reduced outgoing damage is on attacker, but weaken on target = take more)
    if (this._weakenStacks > 0) {
      reduced *= 1 + this._weakenStacks * 0.04;
    }

    this.hp -= reduced;

    // Knockback
    this.velX = -this.facing * knockback;

    // ── JUGGLE LAUNCH CHECK ──
    // Upper attacks and dive attacks launch the target into a juggle state
    const isLauncher = (attacker?.skeleton?.getCurrentAnimName() === 'upperSlash') ||
                       (attacker?.skeleton?.getCurrentAnimName() === 'diveAttack');

    if (isLauncher && !this.juggled) {
      // Launch into juggle
      this.juggled = true;
      this.juggleHits = 1;
      this.airborne = true;
      this.jumpVelY = -250;  // Pop up into the air
      this.airY = 0;
      this.setState(STATES.HIT);
      this.skeleton.play(Moves.REACTION_ANIMS.hitJuggle, () => {
        if (this.hp > 0 && !this.juggled) this.setState(STATES.IDLE);
      });
      this.hitstun = hitstun;
    } else if (this.juggled) {
      // Already juggled — keep juggle going, pop up slightly
      this.jumpVelY = -150;
      this.setState(STATES.HIT);
      this.skeleton.play(Moves.REACTION_ANIMS.hitJuggle, () => {
        if (this.hp > 0 && !this.juggled) this.setState(STATES.IDLE);
      });
      this.hitstun = hitstun;
      // End juggle after max hits
      if (this.juggleHits >= this.juggleMaxHits) {
        this.juggled = false;
        this.juggleHits = 0;
      }
    } else if (knockback >= 15 || this.hp <= 0) {
      // Hitstun / reaction — normal ground hit
      this.setState(STATES.KNOCKDOWN);
      this.skeleton.play(Moves.REACTION_ANIMS.knockdown, () => {
        if (this.hp > 0) this.setState(STATES.IDLE);
      });
      this.invulnFrames = 800;
    } else if (knockback >= 8) {
      this.setState(STATES.HIT);
      this.skeleton.play(Moves.REACTION_ANIMS.hitHeavy, () => {
        this.setState(STATES.IDLE);
      });
      this.hitstun = hitstun;
    } else {
      this.setState(STATES.HIT);
      this.skeleton.play(Moves.REACTION_ANIMS.hitLight, () => {
        this.setState(STATES.IDLE);
      });
      this.hitstun = hitstun;
    }

    // Hit effect
    this.hitEffects.push({
      x: this.x + this.facing * 25,
      y: -35,
      size: isCrit ? 30 : 20,
      color: isCrit ? '#ffff00' : '#ff6600',
      timer: 0,
      maxTime: 300,
    });

    this._soundCallback?.('hit');

    if (this.hp <= 0) {
      this.hp = 0;
      this.setState(STATES.DEAD);
    }

    return reduced;
  }

  // ── POST-HIT PASSIVE ──

  _applyPostHitPassive(damage, target) {
    if (!this.passive) return;
    switch (this.passive.id) {
      case 'lifesteal':
        this.hp = Math.min(this.maxHp, this.hp + damage * 0.08);
        break;
      case 'poison_on_hit':
        if (!target._poisonTimer) target._poisonTimer = 0;
        target._poisonTimer = 3000;
        target._poisonDps = 2;
        break;
      case 'slow_on_hit':
        target._slowTimer = 2000;
        target._originalSpeed = target._originalSpeed || target.speed;
        target.speed = target._originalSpeed * 0.9;
        break;
      case 'stun_chance':
        if (Math.random() < 0.15) { target.hitstun = Math.max(target.hitstun, 500); }
        break;
      case 'energy_on_hit':
        this.energy = Math.min(this.maxEnergy, this.energy + 5);
        break;
      case 'weaken':
        target._weakenStacks = Math.min(5, (target._weakenStacks || 0) + 1);
        break;
      case 'death_mark':
        target._deathMark = (target._deathMark || 0) + 0.02;
        break;
      case 'execute':
        // Execute bonus already applied via _executePassive flag at damage calc time
        break;
    }
  }

  // ── UPDATE ──

  update(dt) {
    const dtSec = dt / 1000;

    // Skeleton animation
    this.skeleton.update(dt);

    // Timers
    this.stateTimer += dt;
    if (this.hitstun > 0) this.hitstun -= dt;
    if (this.blockstun > 0) this.blockstun -= dt;
    if (this.invulnFrames > 0) this.invulnFrames -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Parry window timer
    if (this.parryWindow > 0) this.parryWindow -= dt;
    if (this.parryFlash > 0) this.parryFlash -= dt;

    // Counter window timer
    if (this.counterWindow > 0) this.counterWindow -= dt;

    // ── GRAB SYSTEM TIMERS ──
    if (this.grabStartup > 0) {
      this.grabStartup -= dt;
      if (this.grabStartup <= 0) {
        this._executeGrab();
      }
    }
    if (this.grabActive > 0) {
      this.grabActive -= dt;
      if (this.grabActive <= 0 && this._grabTarget) {
        // Active window expired — execute throw
        if (this._grabTarget.isBeingGrabbed) {
          this._doThrow(this._grabTarget);
        }
      }
    }
    if (this.grabTechWindow > 0) {
      this.grabTechWindow -= dt;
    }

    // ── CHARGE SYSTEM ──
    if (this.isCharging) {
      this.chargeTime += dt * (this._chargeSpeedMult || 1);
      // Update charge level for visuals
      if (this.chargeTime >= 1000) {
        this.chargeLevel = 3;
      } else if (this.chargeTime >= 500) {
        this.chargeLevel = 2;
      } else {
        this.chargeLevel = 1;
      }
      this.chargeGlow = Math.min(1, this.chargeTime / 1000);
      // Re-play hold animation if it finishes (loop it)
      if (!this.skeleton.isPlaying()) {
        this.skeleton.play(Moves.CHARGE_HOLD);
      }
    }

    // Energy regen
    if (this.state !== STATES.ATTACK && this.state !== STATES.SPECIAL && this.state !== STATES.CHARGE) {
      this.energy = Math.min(this.maxEnergy, this.energy + this.energyRegen * dtSec);
    }

    // ── PASSIVE TIMERS ──
    if (this._poisonTimer > 0) {
      this._poisonTimer -= dt;
      this.hp -= (this._poisonDps || 2) * dtSec;
      if (this.hp <= 0) this.hp = 1; // Poison can't kill
    }
    if (this._slowTimer > 0) {
      this._slowTimer -= dt;
      if (this._slowTimer <= 0 && this._originalSpeed) {
        this.speed = this._originalSpeed;
      }
    }

    // ── PASSIVE STAT BOOSTS ──
    if (this.passive) {
      if (this.passive.id === 'speed_boost') {
        this._baseSpeed = this._baseSpeed || this.speed;
        this.speed = this._baseSpeed * 1.2;
      }
      if (this.passive.id === 'crit_boost') this.critChance = Math.max(this.critChance, 0.2);
      if (this.passive.id === 'attack_speed') this.fireRateMult = 1.15;
      if (this.passive.id === 'energy_boost') {
        this._baseEnergyRegen = this._baseEnergyRegen || this.energyRegen;
        this.energyRegen = this._baseEnergyRegen * 1.5;
      }
      if (this.passive.id === 'heal_aura') this.hp = Math.min(this.maxHp, this.hp + 2 * dtSec);
      if (this.passive.id === 'charge_faster') this._chargeSpeedMult = 1.5;
    }

    // ── REVIVE PASSIVES ──
    if (this.passive && this.hp <= 0 && this.state !== STATES.DEAD) {
      if (this.passive.id === 'revive' && !this._revived) {
        this._revived = true;
        this.hp = this.maxHp * 0.3;
        this.invulnFrames = 1000;
        this._soundCallback?.('special');
      }
      if (this.passive.id === 'immortal' && (this._reviveCount || 0) < 2) {
        this._reviveCount = (this._reviveCount || 0) + 1;
        this.hp = this.maxHp * 0.25;
        this.invulnFrames = 1000;
        this._soundCallback?.('special');
      }
    }

    // Apply velocity (knockback/dodge)
    if (Math.abs(this.velX) > 0.5) {
      this.x += this.velX * dtSec * 5;
      this.velX *= 0.88;
    } else {
      this.velX = 0;
    }

    // ── JUMP / AIRBORNE PHYSICS ──
    if (this.airborne) {
      // Gravity — reduced when juggled (floaty feel)
      const gravity = this.juggled ? 500 : 800;
      this.jumpVelY += gravity * dtSec;
      this.airY += this.jumpVelY * dtSec;

      // Land when reaching ground level
      if (this.airY >= 0) {
        this.airY = 0;
        this.jumpVelY = 0;
        this.airborne = false;

        // End juggle on landing
        if (this.juggled) {
          this.juggled = false;
          this.juggleHits = 0;
        }
      }
    }

    // Update effects
    for (let i = this.hitEffects.length - 1; i >= 0; i--) {
      this.hitEffects[i].timer += dt;
      if (this.hitEffects[i].timer >= this.hitEffects[i].maxTime) {
        this.hitEffects.splice(i, 1);
      }
    }

    // Idle animation loop
    if (this.state === STATES.IDLE && !this.skeleton.isPlaying()) {
      this.skeleton.play(Moves.IDLE);
    }

    // Reset active hit when animation ends
    if (!this.skeleton.isPlaying() && this.activeHit) {
      this.activeHit = null;
    }
  }

  // ── RESET FOR NEW ROUND ──

  resetForRound(x) {
    this.hp = this.maxHp;
    this.energy = this.maxEnergy;
    this.x = x;
    this.velX = 0;
    this.state = STATES.IDLE;
    this.hitstun = 0;
    this.blockstun = 0;
    this.invulnFrames = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.hitEffects = [];
    this.slashTrails = [];
    this.activeHit = null;
    this.hitThisSwing = false;
    this.isBlocking = false;
    this.isDodging = false;
    this.parryWindow = 0;
    this.parryFlash = 0;
    this.counterWindow = 0;
    this.isCounterAttack = false;
    this.grabStartup = 0;
    this.grabActive = 0;
    this.grabTechWindow = 0;
    this.isBeingGrabbed = false;
    this.grabbedBy = null;
    this._grabTarget = null;
    this.isCharging = false;
    this.chargeTime = 0;
    this.chargeLevel = 0;
    this.chargeGlow = 0;
    this.airborne = false;
    this.jumpVelY = 0;
    this.airY = 0;
    this.juggled = false;
    this.juggleHits = 0;
    // Passive state resets
    this._poisonTimer = 0;
    this._poisonDps = 0;
    this._slowTimer = 0;
    this._armorStacks = 0;
    this._weakenStacks = 0;
    this._deathMark = 0;
    this._revived = false;
    this._reviveCount = 0;
    this._chargeSpeedMult = 1;
    if (this._originalSpeed) {
      this.speed = this._originalSpeed;
    }
  }

  // Set sound callback
  onSound(callback) {
    this._soundCallback = callback;
  }

  // Get render position
  getRenderX(renderer) {
    return renderer.W / 2 + this.x * renderer.scale + this.skeleton.offsetX * this.facing * renderer.scale;
  }

  getRenderY(renderer) {
    // airY is negative when in the air, so subtracting moves the fighter up on screen
    return renderer.groundY + this.skeleton.offsetY * renderer.scale + this.airY * renderer.scale;
  }
}

export { STATES };
