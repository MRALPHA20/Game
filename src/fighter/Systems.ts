import { ECS, EntityId } from '../core/ECS.js';
import { 
  PositionComponent, 
  HealthComponent, 
  EnergyComponent, 
  CombatComponent, 
  SkeletonComponent, 
  InputComponent,
  StatsComponent
} from './Components.js';
import { STATES, FighterState } from './Fighter.js';
import * as Moves from './Moves.js';
import Input from '../core/Input.js';
import { Rect, Move } from '../types/game.js';
import { SKILL_TREE } from '../data/Skills.js';

export class MovementSystem {
  static update(ecs: ECS, dt: number) {
    const entities = ecs.query(['position', 'combat']);
    const dtSec = dt / 1000;

    for (const id of entities) {
      const pos = ecs.getComponent<PositionComponent>(id, 'position')!;
      const combat = ecs.getComponent<CombatComponent>(id, 'combat')!;

      // Physics & Movement
      if (Math.abs(pos.velX) > 0.1) {
        pos.x += pos.velX * dtSec * 5;
        const friction = pos.airborne ? 0.95 : 0.85;
        pos.velX *= friction;
      } else {
        pos.velX = 0;
      }

      if (pos.airborne) {
        const gravity = pos.juggled ? 400 : 850;
        pos.velY += gravity * dtSec;
        pos.airY += pos.velY * dtSec;

        // Wall Slide / Jump prep
        const arenaHalf = 250;
        if (Math.abs(pos.x) >= arenaHalf - 5 && pos.velY > 0) {
            pos.velY *= 0.8; // Slide down slower
            pos.wallJumped = false;
        }

        if (pos.airY >= 0) {
          pos.airY = 0;
          pos.velY = 0;
          pos.airborne = false;
          pos.juggled = false;
          pos.jumps = pos.maxJumps;
          pos.airDashes = pos.maxAirDashes;
          pos.wallJumped = false;
        }
      }
    }
  }
}

export class CombatSystem {
  static update(ecs: ECS, dt: number) {
    const entities = ecs.query(['combat', 'health', 'energy', 'stats']);
    const dtSec = dt / 1000;

    for (const id of entities) {
      const combat = ecs.getComponent<CombatComponent>(id, 'combat')!;
      const health = ecs.getComponent<HealthComponent>(id, 'health')!;
      const energy = ecs.getComponent<EnergyComponent>(id, 'energy')!;
      const stats = ecs.getComponent<StatsComponent>(id, 'stats')!;

      // Status effects
      if (combat.statuses.burn.timer > 0) {
        combat.statuses.burn.timer -= dt;
        health.hp = Math.max(1, health.hp - combat.statuses.burn.dps * dtSec);
      }
      if (combat.statuses.freeze.timer > 0) combat.statuses.freeze.timer -= dt;
      if (combat.statuses.stun.timer > 0) {
        combat.statuses.stun.timer -= dt;
        if (combat.statuses.stun.timer <= 0 && combat.state === STATES.HIT) {
          CombatSystem.setState(combat, STATES.IDLE);
        }
      }

      // Timers
      combat.stateTimer += dt;
      if (combat.hitstun > 0) combat.hitstun -= dt;
      if (combat.blockstun > 0) combat.blockstun -= dt;
      if (combat.invulnFrames > 0) combat.invulnFrames -= dt;
      if (combat.parryWindow > 0) combat.parryWindow -= dt;
      if (combat.counterWindow > 0) combat.counterWindow -= dt;

      if (combat.comboTimer > 0) {
        combat.comboTimer -= dt;
        if (combat.comboTimer <= 0) combat.comboCount = 0;
      }

      // Traits: Regen
      if (stats.traits.regen && health.hp < health.maxHp) {
        health.hp = Math.min(health.maxHp, health.hp + stats.traits.regen * dtSec);
      }

      // Passive: Second Wind
      if (stats.skillBonuses.secondWind && !stats.secondWindTriggered && health.hp < health.maxHp * 0.3) {
        health.hp = Math.min(health.maxHp, health.hp + 5);
        stats.secondWindTriggered = true;
      }

      // Energy regen
      if (combat.state !== STATES.ATTACK && combat.state !== STATES.SPECIAL && combat.state !== STATES.CHARGE) {
        const regenMult = 1 + stats.skillBonuses.energyRegenMult;
        energy.energy = Math.min(energy.maxEnergy, energy.energy + energy.energyRegen * regenMult * dtSec);
      }

      // Charge logic
      if (combat.isCharging) {
        combat.chargeTime += dt;
        combat.chargeLevel = combat.chargeTime >= 1000 ? 3 : combat.chargeTime >= 500 ? 2 : 1;
        combat.chargeGlow = Math.min(1, combat.chargeTime / 1000);
      }

      // Death check
      if (health.hp <= 0 && combat.state !== STATES.DEAD) {
        CombatSystem.setState(combat, STATES.DEAD);
      }
    }
  }

  static canAct(combat: CombatComponent, pos: PositionComponent): boolean {
    return (combat.state === STATES.IDLE ||
           combat.state === STATES.WALK_F ||
           combat.state === STATES.WALK_B ||
           (pos.airborne && combat.state !== STATES.HIT && combat.state !== STATES.KNOCKDOWN)) 
           && combat.statuses.stun.timer <= 0;
  }

  static isAttacking(combat: CombatComponent): boolean {
    return combat.state === STATES.ATTACK || combat.state === STATES.SPECIAL || combat.state === STATES.CHARGE;
  }

  static setState(combat: CombatComponent, newState: FighterState) {
    combat.state = newState;
    combat.stateTimer = 0;
  }
}

export class AnimationSystem {
  static update(ecs: ECS, dt: number) {
    const entities = ecs.query(['skeleton', 'combat', 'position']);
    for (const id of entities) {
      const skelComp = ecs.getComponent<SkeletonComponent>(id, 'skeleton')!;
      const combat = ecs.getComponent<CombatComponent>(id, 'combat')!;
      const pos = ecs.getComponent<PositionComponent>(id, 'position')!;

      const animSpeed = combat.statuses.freeze.timer > 0 ? combat.statuses.freeze.slowMult : 1;
      skelComp.skeleton.update(dt * animSpeed, pos.x, pos.airY, pos.facing);

      if (combat.state === STATES.IDLE && !skelComp.skeleton.isPlaying()) {
        skelComp.skeleton.play(Moves.IDLE as any);
      }
      
      if (combat.isCharging && !skelComp.skeleton.isPlaying()) {
        skelComp.skeleton.play(Moves.CHARGE_HOLD as any);
      }
    }
  }
}

export class InputSystem {
  static update(ecs: ECS, input: Input, dt: number) {
    const entities = ecs.query(['input', 'combat', 'position', 'skeleton', 'energy', 'stats']);
    for (const id of entities) {
      const inputComp = ecs.getComponent<InputComponent>(id, 'input')!;
      if (!inputComp.isPlayer) continue;

      const combat = ecs.getComponent<CombatComponent>(id, 'combat')!;
      const pos = ecs.getComponent<PositionComponent>(id, 'position')!;
      const skelComp = ecs.getComponent<SkeletonComponent>(id, 'skeleton')!;
      const energy = ecs.getComponent<EnergyComponent>(id, 'energy')!;

      if (!CombatSystem.canAct(combat, pos) || combat.isCharging) {
          if (combat.isCharging && !input.isActionDown('heavy')) {
              this.releaseCharge(ecs, id);
          }
          if (!CombatSystem.canAct(combat, pos)) continue;
      }

      // Movement
      let moving = false;
      if (input.isActionDown('moveRight')) {
        this.move(ecs, id, 1, dt);
        moving = true;
      } else if (input.isActionDown('moveLeft')) {
        this.move(ecs, id, -1, dt);
        moving = true;
      }

      if (!moving && (combat.state === STATES.WALK_F || combat.state === STATES.WALK_B)) {
        CombatSystem.setState(combat, STATES.IDLE);
        skelComp.skeleton.play(Moves.IDLE as any);
      }

      // Jump
      if (input.isActionJustPressed('jump') && pos.jumps > 0) {
        pos.airborne = true;
        pos.velY = -350;
        pos.jumps--;
        CombatSystem.setState(combat, STATES.IDLE);
        skelComp.skeleton.play(Moves.IDLE as any);
      }

      // Attacks
      if (input.isActionJustPressed('light')) {
        const airMove = skelComp.weaponType === 'fists' ? Moves.JUMP_KICK : (Moves as any).AIR_SLASH;
        this.doAttack(ecs, id, (pos.airborne ? airMove : skelComp.moveSet.light) as any);
      } else if (input.isActionJustPressed('heavy')) {
          if (combat.counterWindow > 0 && energy.energy >= 25) {
              this.doAttack(ecs, id, (Moves as any).COUNTER_BURST);
              energy.energy -= 25;
          } else
          if (!pos.airborne) {
              this.chargeAttack(ecs, id);
          } else {
              this.doAttack(ecs, id, Moves.DIVE_ATTACK as any);
          }
      } else if (input.isActionJustPressed('kick')) {
        this.doAttack(ecs, id, skelComp.moveSet.kick as any);
      }
      
      // Specials
      if (input.isActionJustPressed('special1')) this.useSpecial(ecs, id, 0);
      if (input.isActionJustPressed('special2')) this.useSpecial(ecs, id, 1);
      if (input.isActionJustPressed('special3')) this.useSpecial(ecs, id, 2);
    }
  }

  private static move(ecs: ECS, id: EntityId, dir: number, dt: number) {
      const pos = ecs.getComponent<PositionComponent>(id, 'position')!;
      const combat = ecs.getComponent<CombatComponent>(id, 'combat')!;
      const skelComp = ecs.getComponent<SkeletonComponent>(id, 'skeleton')!;
      
      const speedMult = (combat.statuses.freeze.timer > 0 ? combat.statuses.freeze.slowMult : 1);
      const speed = combat.speed * speedMult;
      
      if (dir === pos.facing) {
          pos.x += speed * pos.facing * (dt / 1000);
          if (!pos.airborne && combat.state !== STATES.WALK_F) {
            CombatSystem.setState(combat, STATES.WALK_F);
            skelComp.skeleton.play(Moves.WALK_FORWARD as any);
          }
      } else {
          pos.x -= speed * 0.7 * pos.facing * (dt / 1000);
          if (!pos.airborne && combat.state !== STATES.WALK_B) {
            CombatSystem.setState(combat, STATES.WALK_B);
            skelComp.skeleton.play(Moves.WALK_BACKWARD as any);
          }
      }
  }

  private static chargeAttack(ecs: ECS, id: EntityId) {
      const combat = ecs.getComponent<CombatComponent>(id, 'combat')!;
      const skelComp = ecs.getComponent<SkeletonComponent>(id, 'skeleton')!;
      CombatSystem.setState(combat, STATES.CHARGE);
      combat.isCharging = true;
      combat.chargeTime = 0;
      combat.chargeLevel = 0;
      skelComp.skeleton.play(Moves.CHARGE_HOLD as any);
  }

  private static releaseCharge(ecs: ECS, id: EntityId) {
      const combat = ecs.getComponent<CombatComponent>(id, 'combat')!;
      combat.isCharging = false;
      
      let move: any = Moves.CHARGE_RELEASE_1;
      if (combat.chargeLevel === 2) move = Moves.CHARGE_RELEASE_2;
      if (combat.chargeLevel === 3) move = Moves.CHARGE_RELEASE_3;
      
      this.doAttack(ecs, id, move as any);
  }

  private static doAttack(ecs: ECS, entity: EntityId, move: Move) {
    if (!move) return;
    const combat = ecs.getComponent<CombatComponent>(entity, 'combat')!;
    const skelComp = ecs.getComponent<SkeletonComponent>(entity, 'skeleton')!;
    const stats = ecs.getComponent<StatsComponent>(entity, 'stats')!;

    CombatSystem.setState(combat, STATES.ATTACK);
    combat.hitThisSwing = false;
    combat.canCancel = false;

    skelComp.skeleton.play(move,
      () => { 
        CombatSystem.setState(combat, STATES.IDLE); 
        combat.activeHit = null; 
      },
      (hitbox: Rect, damage: number, kb: number, hitstun: number) => {
        if (!combat.hitThisSwing) {
          const critChance = combat.critChance + stats.skillBonuses.critChance;
          const isCrit = Math.random() < critChance;
          const finalAtk = combat.attack * (1 + stats.skillBonuses.attackMult);
          
          let comboMult = 1;
          if (combat.comboCount > 0) comboMult += stats.skillBonuses.comboDamageMult;
          
          const finalDmg = (damage + finalAtk * 0.3) * (isCrit ? 1.5 : 1) * comboMult;
          combat.activeHit = { hitbox, damage: finalDmg, kb, hitstun, isCrit, moveName: move.name, isCounterBurst: move.name === 'counterBurst', isUltimate: move.name === 'ultimateStrike' };
          combat.hitThisSwing = true;
          combat.canCancel = true;
        }
      }
    );
  }

  private static useSpecial(ecs: ECS, id: EntityId, index: number) {
    const combat = ecs.getComponent<CombatComponent>(id, 'combat')!;
    const pos = ecs.getComponent<PositionComponent>(id, 'position')!;
    const skelComp = ecs.getComponent<SkeletonComponent>(id, 'skeleton')!;
    const energy = ecs.getComponent<EnergyComponent>(id, 'energy')!;

    if (index === 2) {
      const move = (Moves as any).ULTIMATE_STRIKE;
      if (energy.energy >= (move.energyCost || 80)) {
        energy.energy -= move.energyCost || 80;
        CombatSystem.setState(combat, STATES.SPECIAL);
        combat.hitThisSwing = false;
        skelComp.skeleton.play(move,
          () => { CombatSystem.setState(combat, STATES.IDLE); combat.activeHit = null; },
          (hitbox: Rect, damage: number, kb: number, hitstun: number) => {
            if (!combat.hitThisSwing) {
              combat.activeHit = { hitbox, damage: damage + combat.attack * 0.85, kb: kb + 4, hitstun: hitstun + 120, isCrit: true, isUltimate: true, moveName: move.name };
              combat.hitThisSwing = true;
            }
          }
        );
        return;
      }
    }

    const key = skelComp.specials[index];
    if (!key) return;

    const skillData = (Moves.SPECIAL_MOVES as any)[key];
    if (!skillData) return;

    const evoIdx = (skelComp.skillEvolutions[key] as any || 0);
    const skillDef = SKILL_TREE[key];
    const evo = skillDef?.evolutions ? skillDef.evolutions[evoIdx - 1] : null;

    const move = { ...skillData };
    if (evo) {
        if (evo.damageMult) move.damageMult = (move.damageMult || 1) * evo.damageMult;
        if (evo.speedMult) move.speedMult = (move.speedMult || 1) * evo.speedMult;
        if (evo.hitCount) move.hitCount = evo.hitCount;
        if (evo.unblockable) move.unblockable = true;
        if (evo.launcher) move.launcher = true;
    }

    if (energy.energy < (move.energyCost || 0)) return;
    
    if (pos.airborne) {
      if (energy.energy < (move.energyCost || 0) + 20) return;
      energy.energy -= 20;
      pos.velY = 0;
    }

    energy.energy -= move.energyCost || 0;
    CombatSystem.setState(combat, STATES.SPECIAL);
    combat.hitThisSwing = false;
    
    skelComp.skeleton.play(move, 
      () => { CombatSystem.setState(combat, STATES.IDLE); }, 
      (hitbox: Rect, damage: number, kb: number, hitstun: number) => {
        if (!combat.hitThisSwing || move.hitCount > 1) {
          let finalDmg = damage + combat.attack * 0.5;
          if (move.damageMult) finalDmg *= move.damageMult;
          
          combat.activeHit = {
              hitbox, damage: finalDmg, kb, hitstun,
              specialKey: key,
              unblockable: move.unblockable,
              launcher: move.launcher
          };
          if (!move.hitCount || combat.hitstun >= move.hitCount) combat.hitThisSwing = true;
        }
    });
  }
}

export class AISystem {
  static update(ecs: ECS, dt: number, playerEntity: EntityId) {
    const entities = ecs.query(['input', 'combat', 'position']);
    
    const playerPos = ecs.getComponent<PositionComponent>(playerEntity, 'position')!;
    const playerCombat = ecs.getComponent<CombatComponent>(playerEntity, 'combat')!;
    const playerProxy = {
        x: playerPos.x,
        airborne: playerPos.airborne,
        isAttacking: () => CombatSystem.isAttacking(playerCombat),
        isBlocking: playerCombat.isBlocking,
        state: playerCombat.state
    } as any;

    for (const id of entities) {
      const inputComp = ecs.getComponent<InputComponent>(id, 'input')!;
      if (inputComp.isPlayer || !inputComp.ai) continue;

      inputComp.ai.update(dt, playerProxy);
    }
  }
}
