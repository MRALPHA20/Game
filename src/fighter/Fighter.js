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

    this.skeleton.play(move,
      () => {
        // Animation complete
        this.setState(STATES.IDLE);
        this.activeHit = null;
      },
      (hitbox, damage, kb, hitstun) => {
        if (!this.hitThisSwing) {
          const isCrit = Math.random() < this.critChance;
          const finalDamage = (damage + this.attack * 0.3) * comboMult * (isCrit ? 1.5 : 1);
          this.activeHit = {
            hitbox, damage: finalDamage, kb, hitstun, isCrit,
          };
          // Allow cancel after hit connects (combo window)
          this.canCancel = true;
        }
      }
    );

    // Play sound
    if (move.sound) {
      this._soundCallback?.(move.sound);
    }
  }

  // ── TAKE DAMAGE ──

  takeDamage(damage, knockback, hitstun, isCrit = false, attacker = null) {
    if (this.invulnFrames > 0) return 0;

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
    const reduced = Math.max(1, (damage - this.defense * 0.2) * juggleMult);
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

    // Energy regen
    if (this.state !== STATES.ATTACK && this.state !== STATES.SPECIAL) {
      this.energy = Math.min(this.maxEnergy, this.energy + this.energyRegen * dtSec);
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
    this.airborne = false;
    this.jumpVelY = 0;
    this.airY = 0;
    this.juggled = false;
    this.juggleHits = 0;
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
