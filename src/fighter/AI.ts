// ── Enemy AI Behavior Tree ──────────────────────────────────────
// Advanced adaptive AI using a composite tree structure.

import Fighter from './Fighter.js';

// ── Named Difficulty Tiers ──

export interface DifficultyProfile {
  name: string;
  reactionTime: number;
  attackBias: number;
  blockBias: number;
  specialChance: number;
  comboChance: number;
}

export const DIFFICULTY_PROFILES: Record<number, DifficultyProfile> = {
  0: { name: 'Novice',     reactionTime: 500, attackBias: 0.25, blockBias: 0.15, specialChance: 0.05, comboChance: 0.15 },
  1: { name: 'Apprentice', reactionTime: 350, attackBias: 0.40, blockBias: 0.28, specialChance: 0.12, comboChance: 0.30 },
  2: { name: 'Warrior',    reactionTime: 220, attackBias: 0.55, blockBias: 0.48, specialChance: 0.22, comboChance: 0.50 },
  3: { name: 'Master',     reactionTime: 120, attackBias: 0.70, blockBias: 0.63, specialChance: 0.35, comboChance: 0.68 },
  4: { name: 'Legend',     reactionTime: 60,  attackBias: 0.85, blockBias: 0.78, specialChance: 0.50, comboChance: 0.85 },
};

/** Map a 0–1 float to a tier index 0–4. */
function difficultyToTier(difficulty: number): number {
  if (difficulty <= 0.20) return 0;
  if (difficulty <= 0.40) return 1;
  if (difficulty <= 0.60) return 2;
  if (difficulty <= 0.80) return 3;
  return 4;
}

// ── Style Definitions ──
// Styles keep their full shape (dodgeBias, jumpBias, chargeChance) and are
// overlaid with DIFFICULTY_PROFILES values at construction / tier change time.

const AI_STYLES = {
  aggressive: {
    attackBias: 0.8, blockBias: 0.1, dodgeBias: 0.1, jumpBias: 0.2,
    chargeChance: 0.1, specialChance: 0.3, reactionTime: 400, comboChance: 0.5
  },
  defensive:  {
    attackBias: 0.3, blockBias: 0.6, dodgeBias: 0.3, jumpBias: 0.1,
    chargeChance: 0.05, specialChance: 0.15, reactionTime: 200, comboChance: 0.2
  },
  balanced:   {
    attackBias: 0.5, blockBias: 0.3, dodgeBias: 0.3, jumpBias: 0.2,
    chargeChance: 0.15, specialChance: 0.2, reactionTime: 300, comboChance: 0.35
  },
  berserker:  {
    attackBias: 0.95, blockBias: 0.01, dodgeBias: 0.04, jumpBias: 0.3,
    chargeChance: 0.2, specialChance: 0.4, reactionTime: 500, comboChance: 0.7
  },
  ninja:      {
    attackBias: 0.5, blockBias: 0.1, dodgeBias: 0.6, jumpBias: 0.5,
    chargeChance: 0.1, specialChance: 0.35, reactionTime: 150, comboChance: 0.5
  },
  trickster:  {
    attackBias: 0.45, blockBias: 0.12, dodgeBias: 0.72, jumpBias: 0.55,
    chargeChance: 0.04, specialChance: 0.42, reactionTime: 130, comboChance: 0.6
  },
  boss:       {
    attackBias: 0.7, blockBias: 0.3, dodgeBias: 0.3, jumpBias: 0.4,
    chargeChance: 0.25, specialChance: 0.5, reactionTime: 100, comboChance: 0.6
  },
};

// ── Behavior Tree Core ──

export enum NodeStatus {
    SUCCESS,
    FAILURE,
    RUNNING
}

export abstract class BTNode {
    abstract tick(ai: AI, player: Fighter): NodeStatus;
}

export class Sequence extends BTNode {
    constructor(private children: BTNode[]) { super(); }
    tick(ai: AI, player: Fighter): NodeStatus {
        for (const child of this.children) {
            const status = child.tick(ai, player);
            if (status !== NodeStatus.SUCCESS) return status;
        }
        return NodeStatus.SUCCESS;
    }
}

export class Selector extends BTNode {
    constructor(private children: BTNode[]) { super(); }
    tick(ai: AI, player: Fighter): NodeStatus {
        for (const child of this.children) {
            const status = child.tick(ai, player);
            if (status !== NodeStatus.FAILURE) return status;
        }
        return NodeStatus.FAILURE;
    }
}

export class ActionNode extends BTNode {
    constructor(private action: (ai: AI, player: Fighter) => NodeStatus) { super(); }
    tick(ai: AI, player: Fighter): NodeStatus { return this.action(ai, player); }
}

export class ConditionNode extends BTNode {
    constructor(private condition: (ai: AI, player: Fighter) => boolean) { super(); }
    tick(ai: AI, player: Fighter): NodeStatus {
        return this.condition(ai, player) ? NodeStatus.SUCCESS : NodeStatus.FAILURE;
    }
}

// ── AI Controller ──

export default class AI {
  fighter: Fighter;
  difficulty: number;
  /** Current tier index (0–4), derived from difficulty float. */
  difficultyTier: number;
  style: any;
  thinkTimer: number;
  thinkInterval: number;
  actionTimer: number;
  pendingAction: { fn: () => void, delay: number } | null;
  preferredRange: number;
  lastPlayerState: string | null;
  isCharging: boolean;
  moveState: number;
  styleName: string;
  bossPhase2Triggered: boolean;
  /** Phase 3 flag — set when boss drops below 30% HP. */
  phase3Triggered: boolean;
  /** Scene reads this each frame to show a phase banner; reset after reading. */
  phaseChanged: number | null;
  punishWindow: number;
  tricksterTimer: number;
  phase2Move: string;

  // Adaptive tracking
  playerHabits: {
    jumpFreq: number;
    blockFreq: number;
    attackFreq: number;
    samples: number;
  };

  // Part 2 — adaptive runtime overrides (recalculated each frame)
  private _adaptiveAttackBonus: number = 0;
  private _adaptiveBlockBonus: number = 0;

  // Part 4 — combo interrupt tracking
  private _lastInterruptCombo: number = -1;

  // Behavior Tree
  private root: BTNode;

  constructor(fighter: Fighter, difficulty: number = 0.5, style: string = 'balanced') {
    this.fighter = fighter;
    this.difficulty = Math.min(1, Math.max(0, difficulty));
    this.difficultyTier = difficultyToTier(this.difficulty);
    this.styleName = style;

    // Build style from AI_STYLES base, then overlay DIFFICULTY_PROFILES values
    this.style = this._buildStyle(style, this.difficultyTier);

    this.thinkTimer = 0;
    this.thinkInterval = 100 + (1 - this.difficulty) * 300;
    this.actionTimer = 0;
    this.pendingAction = null;

    this.preferredRange = 90 + Math.random() * 50;
    this.lastPlayerState = null;
    this.isCharging = false;
    this.moveState = 0;
    this.bossPhase2Triggered = false;
    this.phase3Triggered = false;
    this.phaseChanged = null;
    this.punishWindow = 0;
    this.tricksterTimer = 0;
    this.phase2Move = 'shadowWave';

    this.playerHabits = { jumpFreq: 0, blockFreq: 0, attackFreq: 0, samples: 0 };

    this.root = this._buildTree();
  }

  // ── Style / tier helpers ──

  /** Merge AI_STYLES entry with DIFFICULTY_PROFILES overlay. */
  private _buildStyle(styleName: string, tier: number): any {
    const base = { ...((AI_STYLES as any)[styleName] || AI_STYLES.balanced) };
    const profile = DIFFICULTY_PROFILES[tier];
    base.reactionTime = profile.reactionTime;
    base.attackBias   = profile.attackBias;
    base.blockBias    = profile.blockBias;
    base.specialChance = profile.specialChance;
    base.comboChance  = profile.comboChance;
    return base;
  }

  /** Apply a DIFFICULTY_PROFILES tier directly onto the live style object. */
  private _applyTier(tier: number): void {
    const profile = DIFFICULTY_PROFILES[tier];
    this.difficultyTier = tier;
    this.style.reactionTime  = profile.reactionTime;
    this.style.attackBias    = profile.attackBias;
    this.style.blockBias     = profile.blockBias;
    this.style.specialChance = profile.specialChance;
    this.style.comboChance   = profile.comboChance;
  }

  // ── Behavior Tree builder ──

  private _buildTree(): BTNode {
    return new Selector([
        // 1. Reactive Layer (Highest priority)
        new Selector([
            new Sequence([
                new ConditionNode((ai, p) => ai._hasPunishWindow(p)),
                new ActionNode((ai, p) => ai._punish(p))
            ]),
            // Anti-Air Reaction
            new Sequence([
                new ConditionNode((ai, p) => p.airborne && Math.random() < ai.difficulty * 0.8),
                new ActionNode((ai, p) => { ai._antiAir(Math.abs(p.x - ai.fighter.x)); return NodeStatus.SUCCESS; })
            ]),
            // Defensive Reaction
            new Sequence([
                new ConditionNode((ai, p) => p.isAttacking() && Math.random() < ai.difficulty),
                new ActionNode((ai, p) => ai._reactToAttack(p))
            ])
        ]),

        // 2. Offensive Layer
        new Sequence([
            new ConditionNode((ai, p) => Math.abs(p.x - ai.fighter.x) < ai.preferredRange + 40),
            new Selector([
                // Special Attack — use effective (adaptive) specialChance
                new Sequence([
                    new ConditionNode((ai, p) => ai.fighter.energy > 40 && Math.random() < ai._effectiveSpecialChance()),
                    new ActionNode((ai, p) => {
                        const idx = Math.floor(Math.random() * ai.fighter.specials.length);
                        ai.fighter.useSpecial(idx);
                        ai.actionTimer = 600;
                        return NodeStatus.SUCCESS;
                    })
                ]),
                // Regular Combo — use effective (adaptive) attackBias
                new ActionNode((ai, p) => {
                    if (Math.random() < ai._effectiveAttackBias()) {
                        ai._chooseAttack(Math.abs(p.x - ai.fighter.x), p);
                        return NodeStatus.SUCCESS;
                    }
                    return NodeStatus.FAILURE;
                })
            ])
        ]),

        // 3. Positioning Layer
        new ActionNode((ai, p) => {
            const dist = Math.abs(p.x - ai.fighter.x);
            if (dist > ai.preferredRange + 80) ai.moveState = 1;
            else if (dist < ai.preferredRange - 40) ai.moveState = -1;
            else ai.moveState = Math.random() < 0.2 ? 0 : ai.moveState;
            return NodeStatus.SUCCESS;
        })
    ]);
  }

  // ── Adaptive bias accessors ──

  private _effectiveAttackBias(): number {
    return Math.min(0.95, this.style.attackBias + this._adaptiveAttackBonus);
  }

  private _effectiveBlockBias(): number {
    return Math.min(0.95, Math.max(0, this.style.blockBias + this._adaptiveBlockBonus));
  }

  private _effectiveSpecialChance(): number {
    return this.style.specialChance;
  }

  // ── Main update loop ──

  update(dt: number, player: Fighter) {
    if (this.fighter.state === 'dead' || (this.fighter.state as string) === 'knockdown') {
      this.moveState = 0;
      return;
    }

    // Adaptive learning
    this.playerHabits.samples++;
    const alpha = 0.02;
    this.playerHabits.jumpFreq   = this.playerHabits.jumpFreq   * (1 - alpha) + (player.airborne     ? alpha : 0);
    this.playerHabits.blockFreq  = this.playerHabits.blockFreq  * (1 - alpha) + (player.isBlocking   ? alpha : 0);
    this.playerHabits.attackFreq = this.playerHabits.attackFreq * (1 - alpha) + (player.isAttacking() ? alpha : 0);

    // ── Part 2: Adaptive mid-fight overrides (recalculate each frame) ──
    this._adaptiveAttackBonus = 0;
    this._adaptiveBlockBonus  = 0;

    if (this.fighter.maxHp > 0) {
      const hpRatio    = this.fighter.hp / this.fighter.maxHp;
      const isLosing   = this.fighter.hp < player.hp;
      const isWinning  = this.fighter.hp > player.hp;

      if (hpRatio < 0.35 && isLosing) {
        // Desperate — attack more, block less
        this._adaptiveAttackBonus = 0.15;
        this._adaptiveBlockBonus  = -0.10;
      } else if (hpRatio > 0.65 && isWinning) {
        // Comfortable lead — play safer
        this._adaptiveAttackBonus = -0.10;
        this._adaptiveBlockBonus  = 0.10;
      }
    }

    // ── Part 3: Boss 3-phase system ──
    if (this.styleName === 'boss' && this.fighter.maxHp > 0) {
      const hpRatio = this.fighter.hp / this.fighter.maxHp;

      // Phase 3 (<30% HP) — takes priority; check before phase 2
      if (!this.phase3Triggered && hpRatio < 0.30) {
        this.phase3Triggered = true;
        // Apply Legend profile
        this._applyTier(4);
        this.style.specialChance = Math.min(0.95, this.style.specialChance + 0.40);
        this.style.attackBias    = Math.min(0.95, this.style.attackBias    + 0.25);
        (this as any).berserk    = true;
        this.phaseChanged        = 3;
        this.thinkInterval       = Math.max(40, this.thinkInterval * 0.5);
        console.log('[AI] Boss phase 3 triggered — LEGEND / BERSERK');
      }
      // Phase 2 (30–50% HP) — only if phase 3 not already reached
      else if (!this.bossPhase2Triggered && !this.phase3Triggered && hpRatio <= 0.50) {
        this.bossPhase2Triggered = true;
        this.fighter.attack *= 1.18;
        this.fighter.speed  *= 1.12;
        this.fighter.energy  = Math.min(this.fighter.maxEnergy, this.fighter.energy + 35);
        this.switchToStyle('trickster');
        // Apply Master profile overlay
        this._applyTier(3);
        this.style.specialChance = Math.min(0.90, this.style.specialChance + 0.20);
        this.thinkInterval       = Math.max(60, this.thinkInterval * 0.6);
        this.phaseChanged        = 2;
        console.log('[AI] Boss phase 2 triggered — MASTER / trickster');
      }
    }

    // Trickster: randomly rotate through all styles every 3 seconds
    if (this.styleName === 'trickster') {
      this.tricksterTimer += dt;
      if (this.tricksterTimer >= 3000) {
        this.tricksterTimer = 0;
        const styleKeys = Object.keys(AI_STYLES).filter(s => s !== 'trickster');
        const nextStyle  = styleKeys[Math.floor(Math.random() * styleKeys.length)];
        const base  = (AI_STYLES as any)[nextStyle];
        const trick = AI_STYLES.trickster;
        // Blend trickster biases with new style; preserve tier-locked speed
        this.style = {
          attackBias:   (base.attackBias   + trick.attackBias)   / 2,
          blockBias:    (base.blockBias    + trick.blockBias)    / 2,
          dodgeBias:    (base.dodgeBias    + trick.dodgeBias)    / 2,
          jumpBias:     (base.jumpBias     + trick.jumpBias)     / 2,
          chargeChance: (base.chargeChance + trick.chargeChance) / 2,
          specialChance: Math.min(0.9, base.specialChance + 0.1),
          reactionTime:  this.style.reactionTime,   // keep phase-locked speed
          comboChance:   Math.max(base.comboChance, trick.comboChance),
        };
        this.root = this._buildTree();
      }
    }

    const playerRecovering = player.hitstun > 0 || player.blockstun > 0 || ((player.state === 'attack' || player.state === 'special') && player.stateTimer > 180);
    this.punishWindow = playerRecovering ? Math.min(420, this.punishWindow + dt) : Math.max(0, this.punishWindow - dt * 2);

    // Apply movement
    if (this.moveState === 1)       this.fighter.moveForward(dt);
    else if (this.moveState === -1) this.fighter.moveBackward(dt);
    else                            this.fighter.stopMoving();

    if (this.pendingAction) {
      this.pendingAction.delay -= dt;
      if (this.pendingAction.delay <= 0) {
        const fn = this.pendingAction.fn;
        this.pendingAction = null;
        fn();
      }
    }

    this.thinkTimer  += dt;
    this.actionTimer -= dt;

    if (this.thinkTimer >= this.thinkInterval && this.actionTimer <= 0) {
      this.thinkTimer = 0;
      this.root.tick(this, player);

      // ── Part 4: Interrupt player combos ──
      const comboCount: number = (player as any).comboCount ?? 0;
      if (comboCount >= 4 && comboCount !== this._lastInterruptCombo) {
        const dist = Math.abs(player.x - this.fighter.x);
        if (dist < 120) {
          // Interrupt chance scales with tier: 0→10%, 1→16%, 2→22%, 3→28%, 4→34%
          const interruptChance = 0.10 + this.difficultyTier * 0.06;
          if (Math.random() < interruptChance) {
            this._lastInterruptCombo = comboCount;
            if (Math.random() < 0.5) {
              this.fighter.attackHeavy();
            } else {
              this.fighter.dodge('back');
            }
            this.actionTimer = 350;
          }
        }
      }
      // Reset interrupt memory when the player's combo string ends
      if (comboCount < 4) {
        this._lastInterruptCombo = -1;
      }
    }
  }

  // ── Reaction helpers ──

  _reactToAttack(player: Fighter): NodeStatus {
    const roll      = Math.random();
    const blockBias = this._effectiveBlockBias();
    if (roll < blockBias) {
        this.fighter.block();
        this.actionTimer = 400;
    } else if (roll < blockBias + (this.style.dodgeBias ?? 0.2)) {
        this.fighter.dodge(Math.random() > 0.5 ? 'back' : 'forward');
        this.actionTimer = 500;
    } else if (this.fighter.energy >= 25 && Math.random() < 0.35) {
        this.fighter.counterBurst();
        this.actionTimer = 520;
    }
    return NodeStatus.SUCCESS;
  }

  _antiAir(dist: number) {
    if (dist < 70) {
      this.fighter.attackLight();
    } else {
      this.fighter.jump();
      this.pendingAction = { delay: 150, fn: () => this.fighter.attackLight() };
    }
    this.actionTimer = 500;
  }

  _chooseAttack(dist: number, player: Fighter) {
    this.moveState = 0;
    const roll = Math.random();
    if (player.isBlocking && dist < 46 && roll < 0.45 && this.fighter.grabThrow(player)) {
        this.actionTimer = 650;
    } else if (player.isBlocking && roll < 0.4) {
        this.fighter.attackHeavy();
    } else if (dist < 60) {
        if (roll < 0.22 && this.fighter.energy >= 80) this.fighter.ultimateStrike();
        else if (roll < 0.5) this.fighter.attackLight();
        else this.fighter.attackHeavy();
    } else {
        if (this.styleName === 'trickster' && this.fighter.energy >= 25 && Math.random() < 0.4) this.fighter.counterBurst();
        else this.fighter.attackKick();
    }
    this.actionTimer = 400 + (1 - this.difficulty) * 300;
  }

  _hasPunishWindow(player: Fighter) {
    return this.punishWindow > 80 && Math.abs(player.x - this.fighter.x) < this.preferredRange + 30;
  }

  _punish(player: Fighter): NodeStatus {
    this.moveState = 0;
    const dist = Math.abs(player.x - this.fighter.x);
    if (dist < 46 && this.fighter.grabThrow(player)) {
      this.actionTimer = 700;
      return NodeStatus.SUCCESS;
    }
    if (this.fighter.energy >= 80 && (player.blockstun > 0 || player.hitstun > 0)) {
      this.fighter.ultimateStrike();
      this.actionTimer = 900;
      return NodeStatus.SUCCESS;
    }
    if (this.fighter.energy >= 25 && (player.isAttacking() || player.blockstun > 0)) {
      this.fighter.counterBurst();
      this.actionTimer = 560;
      return NodeStatus.SUCCESS;
    }
    this.fighter.attackHeavy();
    this.actionTimer = 420;
    return NodeStatus.SUCCESS;
  }

  // ── Public API ──

  switchToStyle(style: string) {
    if ((AI_STYLES as any)[style]) {
        this.styleName = style;
        this.style     = this._buildStyle(style, this.difficultyTier);
        this.root      = this._buildTree();
        console.log(`[AI] Style switched to: ${style}`);
    }
  }

  setDifficulty(diff: number) {
    this.difficulty     = Math.min(1, Math.max(0, diff));
    this.difficultyTier = difficultyToTier(this.difficulty);
    this.thinkInterval  = 100 + (1 - this.difficulty) * 300;
    // Re-overlay tier values onto current style
    this._applyTier(this.difficultyTier);
  }
}

export { AI_STYLES };
