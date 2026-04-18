import { ecs, EntityId } from '../core/ECS.js';
import Skeleton from './Skeleton.js';
import * as Moves from './Moves.js';
import { SKILL_TREE } from '../data/Skills.js';
import { FighterConfig, Move, ISkeleton, Frame, Rect } from '../types/game.js';
import { PassiveEngine } from './PassiveEngine.js';
import {
  PositionComponent,
  HealthComponent,
  EnergyComponent,
  CombatComponent,
  SkeletonComponent,
  InputComponent,
  StatsComponent
} from './Components.js';

export const STATES = {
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
  CHARGE: 'charge',
  AIR_DASH: 'airDash',
} as const;

export type FighterState = typeof STATES[keyof typeof STATES];

export default class Fighter {
  entityId: EntityId;
  
  // Component references for fast access
  _pos: PositionComponent;
  _health: HealthComponent;
  _energy: EnergyComponent;
  _combat: CombatComponent;
  _skeleton: SkeletonComponent;
  _stats: StatsComponent;
  _input: InputComponent;

  _soundCallback: ((name: string) => void) | null = null;
  weatherSpeedMult: number = 1;
  hitCount: number = 0;
  hitEffects: any[] = [];
  slashTrails: any[] = [];
  lastReaction: string | null = null;
  lastHitMeta: any = null;
  petTimer: number = 0;
  _revived: boolean = false;
  _ironWallUsed: boolean = false;
  _iadoFirstHitUsed: boolean = false;
  _wallBounceFrames: number = 0; // frame countdown for wallBounce counter window
  _chainLightningFrames: number = 0; // countdown for chain_lightning second hit
  _chainLightningHit: any = null;   // stored hit to replay at 60% damage

  constructor(config: FighterConfig) {
    this.entityId = ecs.createEntity();

    const pos: PositionComponent = {
      _type: 'position',
      x: config.x || 0,
      y: 0,
      facing: config.facing || 1,
      velX: 0,
      velY: 0,
      airborne: false,
      airY: 0,
      juggled: false,
      juggleHits: 0,
      juggleMaxHits: 6,
      airDashes: 1,
      maxAirDashes: 1,
      jumps: 2,
      maxJumps: 2,
      wallJumped: false
    };

    const health: HealthComponent = {
      _type: 'health',
      hp: config.maxHp || 100,
      maxHp: config.maxHp || 100
    };

    const energy: EnergyComponent = {
      _type: 'energy',
      energy: config.maxEnergy || 100,
      maxEnergy: config.maxEnergy || 100,
      energyRegen: config.energyRegen || 8
    };

    const combat: CombatComponent = {
      _type: 'combat',
      attack: config.attack || 10,
      defense: config.defense || 5,
      speed: config.speed || 150,
      critChance: config.critChance || 0.05,
      state: STATES.IDLE,
      stateTimer: 0,
      hitstun: 0,
      blockstun: 0,
      invulnFrames: 0,
      canCancel: false,
      comboCount: 0,
      comboTimer: 0,
      lastAttack: null,
      activeHit: null,
      hitThisSwing: false,
      justPerfectDodged: false,
      isBlocking: false,
      isDodging: false,
      parryWindow: 0,
      parryFlash: 0,
      counterWindow: 0,
      isCharging: false,
      chargeTime: 0,
      chargeLevel: 0,
      chargeGlow: 0,
      statuses: {
        burn: { timer: 0, dps: 0 },
        freeze: { timer: 0, slowMult: 0.5 },
        stun: { timer: 0 },
      }
    };

    const weaponType = config.weaponType || 'fists';
    const skeleton: SkeletonComponent = {
      _type: 'skeleton',
      skeleton: new Skeleton() as any,
      weaponType: weaponType,
      moveSet: (Moves.MOVE_SETS as any)[weaponType] || Moves.MOVE_SETS.fists,
      specials: config.specials || [],
      skillEvolutions: config.skillEvolutions || {},
      color: config.color || '#0a0a0a',
      eyeColor: config.eyeColor || '#ff4400',
      weaponGlow: config.weaponGlow || null,
      bodyScale: config.bodyScale || 1,
      features: config.features || null,
      koFinisher: config.koFinisher || null
    };
    skeleton.skeleton.weapon = config.weapon || null;

    const stats: StatsComponent = {
      _type: 'stats',
      name: config.name || 'Fighter',
      passive: config.passive || null,
      skillBonuses: config.skillBonuses || {
        attackMult: 0, defenseMult: 0, critChance: 0,
        comboDamageMult: 0, blockEfficiency: 0, secondWind: false,
        energy: 0, energyRegenMult: 0,
      },
      elements: config.elements || {},
      traits: config.traits || {},
      pet: config.pet || null,
      roundWins: 0,
      secondWindTriggered: false
    };

    const input: InputComponent = {
      _type: 'input',
      isPlayer: config.isPlayer || false,
      ai: null
    };

    ecs.addComponent(this.entityId, pos);
    ecs.addComponent(this.entityId, health);
    ecs.addComponent(this.entityId, energy);
    ecs.addComponent(this.entityId, combat);
    ecs.addComponent(this.entityId, skeleton);
    ecs.addComponent(this.entityId, stats);
    ecs.addComponent(this.entityId, input);

    this._pos = pos;
    this._health = health;
    this._energy = energy;
    this._combat = combat;
    this._skeleton = skeleton;
    this._stats = stats;
    this._input = input;
  }

  // Getters/Setters for compatibility
  get x() { return this._pos.x; }
  set x(v) { this._pos.x = v; }
  get y() { return this._pos.y; }
  set y(v) { this._pos.y = v; }
  get facing() { return this._pos.facing; }
  set facing(v) { this._pos.facing = v; }
  get velX() { return this._pos.velX; }
  set velX(v) { this._pos.velX = v; }
  get velY() { return this._pos.velY; }
  set velY(v) { this._pos.velY = v; }
  get airborne() { return this._pos.airborne; }
  set airborne(v) { this._pos.airborne = v; }
  get airY() { return this._pos.airY; }
  set airY(v) { this._pos.airY = v; }

  get hp() { return this._health.hp; }
  set hp(v) { this._health.hp = v; }
  get maxHp() { return this._health.maxHp; }
  set maxHp(v) { this._health.maxHp = v; }
  get energy() { return this._energy.energy; }
  set energy(v) { this._energy.energy = v; }
  get maxEnergy() { return this._energy.maxEnergy; }
  set maxEnergy(v) { this._energy.maxEnergy = v; }

  get state() { return this._combat.state as FighterState; }
  set state(v) { this._combat.state = v; }
  get stateTimer() { return this._combat.stateTimer; }
  set stateTimer(v) { this._combat.stateTimer = v; }
  get hitstun() { return this._combat.hitstun; }
  set hitstun(v) { this._combat.hitstun = v; }
  get blockstun() { return this._combat.blockstun; }
  set blockstun(v) { this._combat.blockstun = v; }
  get activeHit() { return this._combat.activeHit; }
  set activeHit(v) { this._combat.activeHit = v; }
  get hitThisSwing() { return this._combat.hitThisSwing; }
  set hitThisSwing(v) { this._combat.hitThisSwing = v; }
  get justPerfectDodged() { return this._combat.justPerfectDodged; }
  set justPerfectDodged(v) { this._combat.justPerfectDodged = v; }
  get isBlocking() { return this._combat.isBlocking; }
  set isBlocking(v) { this._combat.isBlocking = v; }
  get isDodging() { return this._combat.isDodging; }
  set isDodging(v) { this._combat.isDodging = v; }
  get parryWindow() { return this._combat.parryWindow; }
  set parryWindow(v) { this._combat.parryWindow = v; }
  get canCancel() { return this._combat.canCancel; }
  set canCancel(v) { this._combat.canCancel = v; }
  get isCharging() { return this._combat.isCharging; }
  set isCharging(v) { this._combat.isCharging = v; }
  get chargeLevel() { return this._combat.chargeLevel; }
  set chargeLevel(v) { this._combat.chargeLevel = v; }
  get chargeTime() { return this._combat.chargeTime; }
  set chargeTime(v) { this._combat.chargeTime = v; }
  get chargeGlow() { return this._combat.chargeGlow; }
  set chargeGlow(v) { this._combat.chargeGlow = v; }

  get attack() { return this._combat.attack; }
  set attack(v) { this._combat.attack = v; }
  get defense() { return this._combat.defense; }
  set defense(v) { this._combat.defense = v; }
  get speed() { return this._combat.speed; }
  set speed(v) { this._combat.speed = v; }
  get critChance() { return this._combat.critChance; }
  set critChance(v) { this._combat.critChance = v; }
  get specials() { return this._skeleton.specials; }
  set specials(v) { this._skeleton.specials = v; }
  get color() { return this._skeleton.color; }
  set color(v) { this._skeleton.color = v || '#0a0a0a'; }
  get eyeColor() { return this._skeleton.eyeColor; }
  set eyeColor(v) { this._skeleton.eyeColor = v || '#ff4400'; }
  get weaponGlow() { return this._skeleton.weaponGlow; }
  set weaponGlow(v) { this._skeleton.weaponGlow = v || null; }
  get bodyScale() { return this._skeleton.bodyScale; }
  set bodyScale(v) { this._skeleton.bodyScale = v || 1; }
  get features() { return this._skeleton.features; }
  set features(v) { this._skeleton.features = v || null; }

  get invulnFrames() { return this._combat.invulnFrames; }
  set invulnFrames(v) { this._combat.invulnFrames = v; }
  get comboCount() { return this._combat.comboCount; }
  set comboCount(v) { this._combat.comboCount = v; }
  get comboTimer() { return this._combat.comboTimer; }
  set comboTimer(v) { this._combat.comboTimer = v; }
  get juggled() { return this._pos.juggled; }
  set juggled(v) { this._pos.juggled = v; }

  get skeleton() { return this._skeleton.skeleton; }
  get energyRegen() { return this._energy.energyRegen; }
  get traits() { return this._stats.traits; }
  get statuses() { return this._combat.statuses; }
  get skillBonuses() { return this._stats.skillBonuses; }
  get name() { return this._stats.name; }
  get passive() { return this._stats.passive; }

  private _passiveId() {
    return this._stats.passive?.id || null;
  }

  private _hasPassive(...ids: string[]) {
    const passiveId = this._passiveId();
    return !!passiveId && ids.includes(passiveId);
  }

  // ── STATE MANAGEMENT ──

  setState(newState: FighterState) {
    this._combat.state = newState;
    this._combat.stateTimer = 0;
  }

  /** Release this fighter's ECS entity — call when the owning scene is torn down. */
  destroy() {
    ecs.destroyEntity(this.entityId);
  }

  canAct() {
    return (this.state === STATES.IDLE ||
           this.state === STATES.WALK_F ||
           this.state === STATES.WALK_B ||
           (this.airborne && this.state !== STATES.HIT && this.state !== STATES.KNOCKDOWN)) 
           && this._combat.statuses.stun.timer <= 0;
  }

  isAttacking() {
    return this.state === STATES.ATTACK || this.state === STATES.SPECIAL || this.state === STATES.CHARGE;
  }

  // ── MOVEMENT ──

  moveForward(dt: number) {
    if (!this.canAct() || this._combat.isCharging) return;
    const passiveSpeed = this._hasPassive('speed_boost', 'attack_speed', 'high_speed', 'overclock', 'forest_agility') ? 1.2 : 1;
    const speedMult = (this._combat.statuses.freeze.timer > 0 ? this._combat.statuses.freeze.slowMult : 1) * (this.weatherSpeedMult || 1) * passiveSpeed;
    this._pos.x += this._combat.speed * this._pos.facing * (dt / 1000) * speedMult;
    if (!this.airborne && this.state !== STATES.WALK_F) {
      this.setState(STATES.WALK_F);
      this._skeleton.skeleton.play(Moves.WALK_FORWARD as any);
    }
  }

  moveBackward(dt: number) {
    if (!this.canAct() || this._combat.isCharging) return;
    const passiveSpeed = this._hasPassive('speed_boost', 'attack_speed', 'high_speed', 'overclock', 'forest_agility') ? 1.2 : 1;
    const speedMult = (this._combat.statuses.freeze.timer > 0 ? this._combat.statuses.freeze.slowMult : 1) * (this.weatherSpeedMult || 1) * passiveSpeed;
    this._pos.x -= this._combat.speed * this._pos.facing * (dt / 1000) * 0.7 * speedMult;
    if (!this.airborne && this.state !== STATES.WALK_B) {
      this.setState(STATES.WALK_B);
      this._skeleton.skeleton.play(Moves.WALK_BACKWARD as any);
    }
  }

  stopMoving() {
    if (this.state === STATES.WALK_F || this.state === STATES.WALK_B) {
      this.setState(STATES.IDLE);
      this._skeleton.skeleton.play(Moves.IDLE as any);
    }
  }

  jump() {
    if (!this.canAct() || this._combat.isCharging) return;
    if (this._pos.jumps <= 0) return;

    this._pos.airborne = true;
    this._pos.velY = -350;
    this._pos.jumps--;
    this.setState(STATES.IDLE);
    this._skeleton.skeleton.play(Moves.IDLE as any);
    this._soundCallback?.('dodge');
  }

  wallJump(side: number) {
    if (this.state === STATES.HIT || this.state === STATES.KNOCKDOWN) return;
    this._pos.airborne = true;
    this._pos.velY = -400;
    this._pos.velX = side * 15;
    this._pos.facing = side;
    this._pos.jumps = this._pos.maxJumps - 1;
    this._soundCallback?.('dodge');
  }

  airDash(dirX: number) {
    if (!this.airborne || this._pos.airDashes <= 0 || !this.canAct()) return;
    this.setState(STATES.AIR_DASH);
    this._pos.airDashes--;
    this._combat.invulnFrames = 200;
    this._combat.isDodging = true;
    this._pos.velX = dirX * 25;
    this._pos.velY = -50;
    this._skeleton.skeleton.play(Moves.DEFENSE_MOVES.dodgeForward as any, () => {
      this.setState(STATES.IDLE);
      this._combat.isDodging = false;
    });
    this._soundCallback?.('dodge');
  }

  // ── COMBAT ──

  block() {
    if (!this.canAct() || this.airborne) return;
    if (this.state !== STATES.BLOCK) {
      this.setState(STATES.BLOCK);
      this._combat.isBlocking = true;
      this._combat.parryWindow = 150;
      this._skeleton.skeleton.play(Moves.DEFENSE_MOVES.block as any, () => {
        this.setState(STATES.IDLE);
        this._combat.isBlocking = false;
      });
    } else {
      this._combat.stateTimer = 0;
    }
  }

  dodge(type: string = 'forward') {
    if (!this.canAct() || this._combat.isCharging) return;
    this.setState(STATES.DODGE);
    this._combat.isDodging = true;
    this._combat.invulnFrames = 300;
    const move = type === 'back' ? Moves.DEFENSE_MOVES.dodgeBack : Moves.DEFENSE_MOVES.dodgeForward;
    
    this._skeleton.skeleton.play(move as any, () => {
      this.setState(STATES.IDLE);
      this._combat.isDodging = false;
    });
    this._soundCallback?.('dodge');
    this._pos.velX = this.facing * (type === 'back' ? -15 : 18);
  }

  chargeAttack() {
    if (!this.canAct() || this.airborne) return;
    this.setState(STATES.CHARGE);
    this._combat.isCharging = true;
    this._combat.chargeTime = 0;
    this._combat.chargeLevel = 0;
    this._skeleton.skeleton.play(Moves.CHARGE_HOLD as any);
  }

  releaseCharge() {
    if (!this._combat.isCharging) return;
    this._combat.isCharging = false;
    this.setState(STATES.ATTACK);
    
    let move: any = Moves.CHARGE_RELEASE_1;
    if (this._combat.chargeLevel === 2) move = Moves.CHARGE_RELEASE_2;
    if (this._combat.chargeLevel === 3) move = Moves.CHARGE_RELEASE_3;

    this._combat.hitThisSwing = false;
    this._skeleton.skeleton.play(move as any,
      () => { this.setState(STATES.IDLE); this.activeHit = null; },
      (hitbox: Rect, damage: number, kb: number, hitstun: number) => {
        if (!this._combat.hitThisSwing) {
          const finalAtk = this._combat.attack * (1 + this._stats.skillBonuses.attackMult);
          const finalDmg = (damage + finalAtk * 0.4) * (1 + this._combat.chargeLevel * 0.5);
          this.activeHit = { hitbox, damage: finalDmg, kb: kb * (1 + this._combat.chargeLevel * 0.3), hitstun, isCrit: this._combat.chargeLevel === 3 };
          this._combat.hitThisSwing = true;
        }
      }
    );
  }

  attackLight(_dir: string = 'neutral') {
    if (!this.canAct() && !(this.isAttacking() && this._combat.canCancel)) return;
    if (this.airborne) {
      const airMove = this._skeleton.weaponType === 'fists' ? Moves.JUMP_KICK : (Moves as any).AIR_SLASH;
      this._doAttack(airMove as any);
    } else {
      this._doAttack(this._skeleton.moveSet.light as any);
    }
  }

  attackHeavy(_dir: string = 'neutral') {
    const canCounter = this._combat.counterWindow > 0 || this.justPerfectDodged;
    if (canCounter && this.energy >= 25) {
      this.counterBurst();
      return;
    }
    if (!this.canAct() && !(this.isAttacking() && this._combat.canCancel)) return;
    if (this.airborne) {
      this._doAttack(Moves.DIVE_ATTACK as any);
    } else {
      this._doAttack(this._skeleton.moveSet.heavy as any);
    }
  }

  attackKick(dir: string = 'neutral') {
    if (!this.canAct() && !(this.isAttacking() && this._combat.canCancel)) return;
    if (this.airborne) {
      this._doAttack(Moves.JUMP_KICK as any);
    } else {
      const move = dir === 'heavy'
        ? (this._skeleton.moveSet.heavyKick || this._skeleton.moveSet.kick)
        : this._skeleton.moveSet.kick;
      if (move) this._doAttack(move as any);
    }
  }

  playKOFinisher() {
    let move: any = null;
    if (this._skeleton.koFinisher) {
      move = (Moves.KO_OVERRIDES as any)?.[this._skeleton.koFinisher] || (Moves as any)[this._skeleton.koFinisher];
    }
    if (!move) move = (Moves.KO_FINISHERS as any)[this._skeleton.weaponType] || Moves.KO_FINISHERS.fists;
    if (!move) return;
    this.setState(STATES.SPECIAL);
    this._combat.hitThisSwing = false;
    this._combat.canCancel = false;
    this._skeleton.skeleton.play(move as any, () => {
      this.setState(STATES.IDLE);
      this.activeHit = null;
    });
    this._soundCallback?.(move.sound || 'heavySlash');
  }

  airSlash() {
    if (!this.airborne) return;
    const airMove = this._skeleton.weaponType === 'fists' ? Moves.JUMP_KICK : (Moves as any).AIR_SLASH;
    this._doAttack(airMove as any);
  }

  grabThrow(target: Fighter | null) {
    if (!this.canAct() || this.airborne || !target) return false;

    const distance = Math.abs(target.x - this.x);
    const sameHeight = Math.abs((target.airY || 0) - (this.airY || 0)) < 30;
    const canGrab = distance <= 50 && sameHeight && !target.airborne && target.invulnFrames <= 0 && target.state !== STATES.DEAD;

    this.setState(STATES.SPECIAL);
    this._combat.hitThisSwing = true;
    this._combat.canCancel = false;

    if (!canGrab) {
      this._skeleton.skeleton.play((Moves as any).GRAB_WHIFF, () => this.setState(STATES.IDLE));
      this._soundCallback?.('dodge');
      return false;
    }

    target.setState(STATES.HIT);
    target._combat.hitstun = 450;
    target._combat.isBlocking = false;
    target._combat.isDodging = false;
    target._pos.x = this.x + this.facing * 28;
    target._pos.velX = 0;
    target._pos.airborne = false;
    target._pos.airY = 0;

    this._skeleton.skeleton.play((Moves as any).GRAB_REACH, () => {
      this._skeleton.skeleton.play((Moves as any).GRAB_THROW, () => {
        this.setState(STATES.IDLE);
        this.activeHit = null;
      });

      const throwDamage = this.attack * 1.1 + 18;
      target.lastReaction = 'THROW!';
      target.takeDamage(throwDamage, 18, 420, false, this, true);
    });
    this._soundCallback?.('heavySlash');
    return true;
  }

  ultimateStrike() {
    if (!this.canAct() || this.energy < 80) return false;
    this.energy -= 80;
    this.setState(STATES.SPECIAL);
    this._combat.hitThisSwing = false;
    this._combat.canCancel = false;
    const move = (Moves as any).ULTIMATE_STRIKE as Move;
    this._skeleton.skeleton.play(move as any,
      () => { this.setState(STATES.IDLE); this.activeHit = null; },
      (hitbox: Rect, damage: number, kb: number, hitstun: number) => {
        if (!this._combat.hitThisSwing) {
          const finalDmg = damage + this._combat.attack * 0.85;
          this.activeHit = {
            hitbox, damage: finalDmg, kb: kb + 4, hitstun: hitstun + 120,
            isCrit: true, isUltimate: true, moveName: move.name,
          };
        }
      }
    );
    this._soundCallback?.(move.sound || 'special');
    return true;
  }

  counterBurst() {
    if ((!this.canAct() && this._combat.counterWindow <= 0 && !this.justPerfectDodged) || this.energy < 25) return false;
    this.energy -= 25;
    this.justPerfectDodged = false;
    this.setState(STATES.SPECIAL);
    this._combat.hitThisSwing = false;
    this._combat.canCancel = false;
    const move = (Moves as any).COUNTER_BURST as Move;
    this._combat.counterWindow = 0;
    this._skeleton.skeleton.play(move as any,
      () => { this.setState(STATES.IDLE); this.activeHit = null; },
      (hitbox: Rect, damage: number, kb: number, hitstun: number) => {
        if (!this._combat.hitThisSwing) {
          this.activeHit = {
            hitbox, damage: damage + this._combat.attack * 0.45, kb: kb + 2, hitstun: hitstun + 80,
            isCrit: true, isCounter: true, isCounterBurst: true, moveName: move.name,
          };
        }
      }
    );
    this._soundCallback?.(move.sound || 'special');
    return true;
  }

  wallBounce(target: Fighter | null): boolean {
    if (!this.canAct() || this.airborne || !target) return false;
    const dist = Math.abs(target.x - this.x);
    const nearWall = Math.abs(target.x) >= 190;  // within ~60px of ±250 wall
    if (dist > 80 || !nearWall) return false;
    if (this.energy < 20) return false;
    this.energy -= 20;
    this._doAttack((Moves as any).WALL_BOUNCE as Move);
    // Safe frame countdown — checked in update(), cancelled if fighter dies
    this._wallBounceFrames = 12;
    return true;
  }

  useSpecial(index: number, dir: 'forward' | 'backward' | 'neutral' = 'neutral') {
    if (!this.canAct()) return;
    if (index === 2 && this.energy >= 80) {
      this.ultimateStrike();
      return;
    }
    const key = this._skeleton.specials[index];
    if (!key) return;

    const skillData = (Moves.SPECIAL_MOVES as any)[key];
    if (!skillData) return;

    const evoIdx = (this._skeleton.skillEvolutions[key] as any || 0);
    const skillDef = SKILL_TREE[key];
    const evo = skillDef?.evolutions ? skillDef.evolutions[evoIdx - 1] : null;

    const move = { ...skillData };
    // Directional Variants
    if (dir === 'forward') {
        move.offsetX = (move.offsetX || 0) + 20;
        move.damageMult = (move.damageMult || 1) * 1.1;
    } else if (dir === 'backward') {
        move.offsetX = (move.offsetX || 0) - 15;
        move.invulnFrames = (move.invulnFrames || 0) + 120;
    }

    if (evo) {        if (evo.damageMult) move.damageMult = (move.damageMult || 1) * evo.damageMult;
        if (evo.speedMult) move.speedMult = (move.speedMult || 1) * evo.speedMult;
        if (evo.hitCount) move.hitCount = evo.hitCount;
        if (evo.unblockable) move.unblockable = true;
        if (evo.fullScreen) move.fullScreen = true;
        if (evo.launcher) move.launcher = true;
    }

    if (this.energy < (move.energyCost || 0)) return;
    
    if (this.airborne) {
      if (this.energy < (move.energyCost || 0) + 20) return;
      this.energy -= 20;
      this._pos.velY = 0;
    }

    this.energy -= move.energyCost || 0;
    this.setState(STATES.SPECIAL);
    this._combat.hitThisSwing = false;
    
    const onComplete = () => { this.setState(STATES.IDLE); };
    const onHit = (hitbox: Rect, damage: number, kb: number, hitstun: number) => {
        if (!this._combat.hitThisSwing || move.hitCount > 1) {
          let finalDmg = damage + this._combat.attack * 0.5;
          if (move.damageMult) finalDmg *= move.damageMult;
          
          const elementMap: Record<string, string> = {
              fireball: 'fire', iceShard: 'frost', lightningBolt: 'lightning',
              shadowWave: 'void', waterSlash: 'water', dragonRoar: 'fire',
              meteorStrike: 'fire', lightningStrike: 'lightning', frostBite: 'frost'
          };

          this.activeHit = {
              hitbox, damage: finalDmg, kb, hitstun,
              specialKey: key,
              element: elementMap[key] || null,
              unblockable: move.unblockable,
              launcher: move.launcher,
              moveName: move.name,
          };          if (!move.hitCount || this.hitCount >= move.hitCount) this._combat.hitThisSwing = true;
        }
    };

    this._skeleton.skeleton.play(move as any, onComplete, onHit);

    // chain_lightning: 30% chance to queue a second hit at 60% damage after 150ms (~9 frames at 60fps)
    if (this._hasPassive('chain_lightning') && Math.random() < 0.3) {
      this._chainLightningFrames = 9;
      this._chainLightningHit = null; // will be captured once activeHit is set
    }
  }

  _doAttack(move: Move) {
    if (!move) return;
    this.setState(STATES.ATTACK);
    this._combat.hitThisSwing = false; this._combat.canCancel = false;
    const isCounter = this._combat.counterWindow > 0;
    if (isCounter) this._combat.counterWindow = 0;

    this._skeleton.skeleton.play(move as any,
      () => { this.setState(STATES.IDLE); this.activeHit = null; },
      (hitbox: Rect, damage: number, kb: number, hitstun: number) => {
        if (!this._combat.hitThisSwing) {
          const critChance = Math.max(
            this._combat.critChance + this._stats.skillBonuses.critChance,
            this._hasPassive('crit_boost') ? 0.2 : 0
          );
          // shadow_step: every 5th hit in a combo is a guaranteed crit
          const shadowStepCrit = this._hasPassive('shadow_step') && this._combat.comboCount > 0 && this._combat.comboCount % 5 === 0;
          const isCrit = shadowStepCrit || Math.random() < critChance;
          // lethal: crits deal 3× instead of 1.5×
          let critMult = isCrit ? (this._hasPassive('lethal') ? 3 : 1.5) : 1;
          // iaido: first attack of each round deals 3× if samurai has not been hit yet
          if (this._hasPassive('iaido') && !this._iadoFirstHitUsed && !this._ironWallUsed) {
            critMult *= 3;
            this._iadoFirstHitUsed = true;
          }

          let finalAtk = this._combat.attack * (1 + this._stats.skillBonuses.attackMult);
          // berserker: +1% attack per 10% HP missing, capped at +10%
          if (this._hasPassive('berserker') && this.maxHp > 0) {
            const missingRatio = 1 - (this.hp / this.maxHp);
            finalAtk *= 1 + Math.min(0.10, Math.floor(missingRatio * 10) * 0.01);
          }

          let comboMult = 1;
          if (this._combat.comboCount > 0) comboMult += this._stats.skillBonuses.comboDamageMult;
          if (this._hasPassive('combo_master')) comboMult += 0.15;

          let finalDmg = (damage + finalAtk * 0.3) * (isCounter ? 2 : 1) * critMult * comboMult;
          if (this._hasPassive('backstab') && this._combat.comboCount === 0) finalDmg *= 2;
          if (this._hasPassive('rage') && this.maxHp > 0) {
            const missingHpRatio = 1 - (this.hp / this.maxHp);
            finalDmg *= 1 + missingHpRatio * 0.5;
          }
          const finalKb = kb * (isCounter ? 1.5 : 1) * (this._hasPassive('heavy_hits') ? 1.5 : 1);
          // PassiveEngine: skin passive damage modifiers after base calculation
          finalDmg = PassiveEngine.onHit(this, null, finalDmg, isCrit);
          this.activeHit = { hitbox, damage: finalDmg, kb: finalKb, hitstun, isCrit, isCounter, moveName: move.name };

          if (this._stats.traits.lifesteal && finalDmg > 0) {
              this.hp = Math.min(this.maxHp, this.hp + finalDmg * this._stats.traits.lifesteal);
          }

          // phantom_shot: every 3rd consecutive hit fires a second phantom strike at 50% damage
          if (this._hasPassive('phantom_shot') && this._combat.comboCount > 0 && this._combat.comboCount % 3 === 0) {
            this.activeHit = { ...this.activeHit!, damage: (this.activeHit?.damage ?? 0) + finalDmg * 0.5 };
          }

          this._combat.canCancel = true;
        }
      }
    );
    this._soundCallback?.(move.sound || '');
  }

  applyStatus(type: string, duration: number, value: number = 0) {
    if (this._combat.invulnFrames > 0) return;
    if (type === 'burn') { this._combat.statuses.burn.timer = duration; this._combat.statuses.burn.dps = value; }
    else if (type === 'freeze') { this._combat.statuses.freeze.timer = duration; this._combat.statuses.freeze.slowMult = value || 0.5; }
    else if (type === 'stun') { this._combat.statuses.stun.timer = duration; this.setState(STATES.HIT); this._skeleton.skeleton.play(Moves.REACTION_ANIMS.hitHeavy as any); }
  }

  update(dt: number) {
    const dtSec = dt / 1000;

    // Status effects
    if (this._combat.statuses.burn.timer > 0) {
      this._combat.statuses.burn.timer -= dt;
      this._health.hp = Math.max(1, this._health.hp - this._combat.statuses.burn.dps * dtSec);
    }
    if (this._combat.statuses.freeze.timer > 0) this._combat.statuses.freeze.timer -= dt;
    if (this._combat.statuses.stun.timer > 0) {
      this._combat.statuses.stun.timer -= dt;
      if (this._combat.statuses.stun.timer <= 0 && this.state === STATES.HIT) this.setState(STATES.IDLE);
    }

    const animSpeed = this._combat.statuses.freeze.timer > 0 ? this._combat.statuses.freeze.slowMult : 1;
    this._skeleton.skeleton.update(dt * animSpeed, this.x, this.airY, this.facing);

    // Timers
    this._combat.stateTimer += dt;
    if (this._combat.hitstun > 0) this._combat.hitstun -= dt;
    if (this._combat.blockstun > 0) this._combat.blockstun -= dt;
    if (this._combat.invulnFrames > 0) this._combat.invulnFrames -= dt;
    if (this._combat.parryWindow > 0) this._combat.parryWindow -= dt;
    if (this._combat.counterWindow > 0) this._combat.counterWindow -= dt;

    if (this._combat.comboTimer > 0) {
      this._combat.comboTimer -= dt;
      if (this._combat.comboTimer <= 0) this._combat.comboCount = 0;
    }

    // wallBounce counter window — opened after hit lands, cancelled on death
    if (this._wallBounceFrames > 0 && this.hp > 0) {
      this._wallBounceFrames--;
      if (this._wallBounceFrames === 0 && this._combat.counterWindow <= 0) {
        this._combat.counterWindow = 400;
      }
    } else {
      this._wallBounceFrames = 0;
    }

    // chain_lightning: countdown to second hit; capture activeHit as soon as it is set
    if (this._chainLightningFrames > 0) {
      if (this._combat.activeHit && !this._chainLightningHit) {
        this._chainLightningHit = this._combat.activeHit;
      }
      this._chainLightningFrames--;
      if (this._chainLightningFrames === 0 && this._chainLightningHit) {
        this.activeHit = { ...this._chainLightningHit, damage: this._chainLightningHit.damage * 0.6 };
        this._chainLightningHit = null;
      }
    }

    // Traits: Regen
    if (this._stats.traits.regen && this._health.hp < this._health.maxHp) {
        this._health.hp = Math.min(this._health.maxHp, this._health.hp + this._stats.traits.regen * dtSec);
    }

    // Passive: Second Wind
    if (this._stats.skillBonuses.secondWind && !this._stats.secondWindTriggered && this._health.hp < this._health.maxHp * 0.3) {
      this._health.hp = Math.min(this._health.maxHp, this._health.hp + 5);
      this._stats.secondWindTriggered = true;
    }

    // Physics & Movement
    if (Math.abs(this._pos.velX) > 0.1) {
      this._pos.x += this._pos.velX * dtSec * 5;
      const friction = this._pos.airborne ? 0.95 : 0.85;
      this._pos.velX *= friction;
    } else {
      this._pos.velX = 0;
    }

    if (this._pos.airborne) {
      const gravity = this._pos.juggled ? 400 : 850;
      this._pos.velY += gravity * dtSec;
      this._pos.airY += this._pos.velY * dtSec;

      // Wall Slide / Jump prep
      const arenaHalf = 250;
      if (Math.abs(this._pos.x) >= arenaHalf - 5 && this._pos.velY > 0) {
          this._pos.velY *= 0.8; // Slide down slower
          this._pos.wallJumped = false;
      }

      if (this._pos.airY >= 0) {
        this._pos.airY = 0;
        this._pos.velY = 0;
        this._pos.airborne = false;
        this._pos.juggled = false;
        this._pos.jumps = this._pos.maxJumps;
        this._pos.airDashes = this._pos.maxAirDashes;
        this._pos.wallJumped = false;
      }
    }

    // Energy regen
    if (this.state !== STATES.ATTACK && this.state !== STATES.SPECIAL && this.state !== STATES.CHARGE) {
      const regenMult = 1 + this._stats.skillBonuses.energyRegenMult;
      const passiveRegen = this._hasPassive('energy_boost', 'inner_battery', 'mana_flow') ? 1.5 : 1;
      // chi_flow: 2× regen when below 30% energy
      const chiFlowMult = this._hasPassive('chi_flow') && this._energy.energy < this._energy.maxEnergy * 0.3 ? 2 : 1;
      const passiveRegenMult = PassiveEngine.onEnergyRegen(this);
      this._energy.energy = Math.min(this._energy.maxEnergy, this._energy.energy + this._energy.energyRegen * regenMult * passiveRegen * chiFlowMult * passiveRegenMult * dtSec);
    }

    // PassiveEngine: low-HP passive effects (e.g. nano_repair)
    if (this._health.maxHp > 0 && this._health.hp > 0) {
      const hpPct = this._health.hp / this._health.maxHp;
      if (hpPct < 0.3) {
        PassiveEngine.onLowHP(this, hpPct, dtSec);
      }
    }

    // Charge logic
    if (this._combat.isCharging) {
      this._combat.chargeTime += dt;
      this._combat.chargeLevel = this._combat.chargeTime >= 1000 ? 3 : this._combat.chargeTime >= 500 ? 2 : 1;
      this._combat.chargeGlow = Math.min(1, this._combat.chargeTime / 1000);
      if (!this._skeleton.skeleton.isPlaying()) this._skeleton.skeleton.play(Moves.CHARGE_HOLD as any);
    }

    if (this.state === STATES.IDLE && !this._skeleton.skeleton.isPlaying()) {
      this._skeleton.skeleton.play(Moves.IDLE as any);
    }
  }

  takeDamage(damage: number, knockback: number, hitstun: number, _isCrit: boolean = false, attacker: Fighter | null = null, armorBreak: boolean = false) {
    this.lastHitMeta = { blocked: false, parried: false, perfectDodge: false, counterHit: false, wallBounce: false, damage: 0, isUltimate: !!attacker?.activeHit?.isUltimate, isCounterBurst: !!attacker?.activeHit?.isCounterBurst };
    if (this._combat.invulnFrames > 0) {
        if (this._combat.isDodging && this._combat.invulnFrames > 150) {
            this.justPerfectDodged = true;
            this.lastHitMeta.perfectDodge = true;
        }
        return 0;
    }

    // Traits: Reflect
    if (this._stats.traits.reflect && attacker && !armorBreak) {
        attacker.takeDamage(damage * this._stats.traits.reflect, 0, 0, false, null, true);
    }

    // Parry/Block logic
    if (this._combat.isBlocking && this._combat.parryWindow > 0) {
      this.lastHitMeta.parried = true;
      this._triggerParry(attacker); return 0;
    }
    if (this._combat.isBlocking && !armorBreak) {
      // blur: 15% chance to fully evade the hit while blocking
      if (this._hasPassive('blur') && Math.random() < 0.15) {
        this.lastHitMeta.blocked = true;
        this.lastHitMeta.damage = 0;
        this.lastReaction = 'BLUR!';
        this._soundCallback?.('dodge');
        return 0;
      }
      const efficiency = 0.8 + (this._stats.skillBonuses.blockEfficiency || 0);
      const chip = Math.max(1, damage * (1 - efficiency) - this._combat.defense * 0.3);
      this._health.hp -= chip; this._combat.blockstun = 200; this._pos.velX = -this._pos.facing * knockback * 0.3;
      this.lastHitMeta.blocked = true;
      this.lastHitMeta.damage = chip;
      this._soundCallback?.('block'); return chip;
    }

    // iron_wall: absorb the very first hit of each round entirely
    if (this._hasPassive('iron_wall') && !this._ironWallUsed) {
      this._ironWallUsed = true;
      this.lastReaction = 'IRON WALL!';
      this.lastHitMeta.damage = 0;
      this._soundCallback?.('block');
      return 0;
    }

    // Scale damage
    const defBonus = 1 + this._stats.skillBonuses.defenseMult;
    let reduced = Math.max(1, damage - this._combat.defense * defBonus * 0.2);
    if (this._hasPassive('damage_reduction', 'armor_up', 'hero_resistance', 'holy_armor')) {
      reduced *= 0.85;
    }

    // Elemental Reactions
    const el = attacker?.activeHit?.element;
    this.lastReaction = null;
    if (el) {
        // Melt: Fire on Frozen
        if (el === 'fire' && this._combat.statuses.freeze.timer > 0) {
            reduced *= 1.8;
            this._combat.statuses.freeze.timer = 0;
            this.lastReaction = 'MELT!';
        }
        // Superconduct: Lightning on Frozen
        else if (el === 'lightning' && this._combat.statuses.freeze.timer > 0) {
            reduced *= 1.4;
            this.applyStatus('stun', 500);
            this.lastReaction = 'SUPERCONDUCT!';
        }
        // Apply Status
        if (el === 'fire') this.applyStatus('burn', 3000, reduced * 0.15);
        if (el === 'frost') this.applyStatus('freeze', 2500, 0.4);
        if (el === 'lightning' && Math.random() < 0.25) this.applyStatus('stun', 400);
    }

    const attackerPassive = attacker?._passiveId?.();
    if (attackerPassive === 'burn_on_hit' || attackerPassive === 'solar_flare_ra') {
      this.applyStatus('burn', 2500, Math.max(2, reduced * 0.1));
    }
    if (attackerPassive === 'poison_on_hit') {
      this.applyStatus('burn', 3000, Math.max(1, reduced * 0.08));
    }
    if (attackerPassive === 'slow_on_hit' || attackerPassive === 'absolute_zero') {
      this.applyStatus('freeze', 1800, 0.75);
    }
    if ((attackerPassive === 'execute' || attackerPassive === 'snap_p') && this.maxHp > 0 && this.hp / this.maxHp <= 0.3) {
      reduced *= 1.3;
    }
    if ((attackerPassive === 'stun_chance' || attackerPassive === 'short_circuit') && Math.random() < 0.15) {
      this.applyStatus('stun', 450);
    }

    const wasAttacking = this.state === STATES.ATTACK || this.state === STATES.SPECIAL || this.state === STATES.CHARGE;
    if (wasAttacking && this._combat.stateTimer < 220) {
      reduced *= 1.15;
      hitstun += 120;
      this.lastReaction = 'COUNTER!';
      this.lastHitMeta.counterHit = true;
    }

    if (this._pos.juggled) { reduced *= 0.8; this._pos.juggleHits++; }
    // PassiveEngine: defender skin passives (ghost_dodge, shadow_clone, thorns, etc.)
    reduced = PassiveEngine.onReceiveHit(this, attacker, reduced);
    this._health.hp -= reduced;
    this._pos.velX = -this._pos.facing * knockback;
    this.lastHitMeta.damage = reduced;

    const projectedX = this._pos.x + this._pos.velX * 2.4;
    const willWallBounce = Math.abs(projectedX) >= 245 && (this._pos.airborne || this._pos.juggled || knockback >= 14);
    if (willWallBounce) {
      this._pos.x = Math.sign(projectedX) * 245;
      this._pos.airborne = true;
      this._pos.juggled = true;
      this._pos.velX = -Math.sign(projectedX) * Math.max(8, knockback * 0.7);
      this._pos.velY = Math.min(this._pos.velY, -150);
      hitstun += 160;
      this.lastReaction = 'WALL BOUNCE!';
      this.lastHitMeta.wallBounce = true;
    }

    // Launch/Reaction
    const isLauncher = (attacker?.skeleton as any)?.getCurrentAnimName() === 'upperSlash';
    if (isLauncher && !this._pos.juggled) {
      this._pos.juggled = true; this._pos.airborne = true; this._pos.velY = -280;
      this.setState(STATES.HIT); this._skeleton.skeleton.play(Moves.REACTION_ANIMS.hitJuggle as any);
    } else if (this._pos.juggled) {
      this._pos.velY = -120; // Pop up
      this.setState(STATES.HIT); this._skeleton.skeleton.play(Moves.REACTION_ANIMS.hitJuggle as any);
      if (this._pos.juggleHits >= this._pos.juggleMaxHits) this._pos.juggled = false;
    } else if (knockback >= 15 || this._health.hp <= 0) {
      this.setState(STATES.KNOCKDOWN); this._skeleton.skeleton.play(Moves.REACTION_ANIMS.knockdown as any);
      this._combat.invulnFrames = 800;
    } else {
      this.setState(STATES.HIT); this._skeleton.skeleton.play((knockback >= 8 ? Moves.REACTION_ANIMS.hitHeavy : Moves.REACTION_ANIMS.hitLight) as any);
    }

    this._combat.hitstun = hitstun;
    this._soundCallback?.('hit');
    if (this._health.hp <= 0) {
      if ((this._hasPassive('revive', 'immortal', 'undying')) && !this._revived) {
        this._revived = true;
        // undying: survive at 1 HP; revive/immortal restore 30%
        this._health.hp = this._hasPassive('undying') ? 1 : Math.max(1, this._health.maxHp * 0.3);
        this._combat.invulnFrames = 800;
        this.setState(STATES.IDLE);
      } else {
        this._health.hp = 0;
        this.setState(STATES.DEAD);
        // PassiveEngine: on-kill skin passive rewards
        if (attacker) PassiveEngine.onKill(attacker, this);
      }
    }
    return reduced;
  }

  _triggerParry(attacker: Fighter | null) {
    this._combat.parryFlash = 200; this._combat.counterWindow = 500;
    if (attacker) {
      attacker.setState(STATES.PARRY_STUN); attacker._combat.hitstun = 400;
      attacker.skeleton.play(Moves.REACTION_ANIMS.parryStun as any);
    }
    this._soundCallback?.('parry');
  }

  onSound(callback: (name: string) => void) { this._soundCallback = callback; }
  getRenderX(r: any) { return r.W / 2 + this._pos.x * r.scale + this._skeleton.skeleton.offsetX * this._pos.facing * r.scale; }
  getRenderY(r: any) { return r.groundY + this._skeleton.skeleton.offsetY * r.scale + this._pos.airY * r.scale; }

  resetForRound(x: number) {
    this._health.hp = this._health.maxHp; this._energy.energy = this._energy.maxEnergy; this._pos.x = x; this._pos.velX = 0; this._pos.velY = 0;
    this.setState(STATES.IDLE); this._combat.hitstun = 0; this._combat.blockstun = 0; this._combat.invulnFrames = 0;
    this._pos.airborne = false; this._pos.airY = 0; this._pos.jumps = this._pos.maxJumps; this._pos.airDashes = this._pos.maxAirDashes;
    this._combat.statuses.burn.timer = 0; this._combat.statuses.freeze.timer = 0; this._combat.statuses.stun.timer = 0;
    this._stats.secondWindTriggered = false;
    this._revived = false;
    this._ironWallUsed = false;
    this._iadoFirstHitUsed = false;
    this._chainLightningFrames = 0;
    this._chainLightningHit = null;
    this.lastHitMeta = null;
    // PassiveEngine: reset per-round skin passive state
    PassiveEngine.onRoundStart(this);
  }
}
