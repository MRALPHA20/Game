// ── Enemy AI Behavior Tree ──────────────────────────────────────
// Advanced adaptive AI using a composite tree structure.

import Fighter from './Fighter.js';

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
  style: any;
  thinkTimer: number;
  thinkInterval: number;
  actionTimer: number;
  pendingAction: { fn: () => void, delay: number } | null;
  preferredRange: number;
  lastPlayerState: string | null;
  isCharging: boolean;
  moveState: number;
  
  // Behavior Tree
  private root: BTNode;

  // Adaptive tracking
  playerHabits: {
    jumpFreq: number;
    blockFreq: number;
    attackFreq: number;
    samples: number;
  };

  constructor(fighter: Fighter, difficulty: number = 0.5, style: string = 'balanced') {
    this.fighter = fighter;
    this.difficulty = Math.min(1, Math.max(0, difficulty));
    this.style = { ...(AI_STYLES as any)[style] || AI_STYLES.balanced };

    this.thinkTimer = 0;
    this.thinkInterval = 100 + (1 - this.difficulty) * 300;
    this.actionTimer = 0;
    this.pendingAction = null;
    
    this.preferredRange = 90 + Math.random() * 50;
    this.lastPlayerState = null;
    this.isCharging = false;
    this.moveState = 0;

    this.playerHabits = { jumpFreq: 0, blockFreq: 0, attackFreq: 0, samples: 0 };

    this.root = this._buildTree();
  }

  private _buildTree(): BTNode {
    return new Selector([
        // 1. Reactive Layer (Highest priority)
        new Selector([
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
                // Special Attack
                new Sequence([
                    new ConditionNode((ai, p) => ai.fighter.energy > 40 && Math.random() < ai.style.specialChance),
                    new ActionNode((ai, p) => {
                        const idx = Math.floor(Math.random() * ai.fighter.specials.length);
                        ai.fighter.useSpecial(idx);
                        ai.actionTimer = 600;
                        return NodeStatus.SUCCESS;
                    })
                ]),
                // Regular Combo
                new ActionNode((ai, p) => {
                    if (Math.random() < ai.style.attackBias) {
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

  update(dt: number, player: Fighter) {
    if (this.fighter.state === 'dead' || (this.fighter.state as string) === 'knockdown') {
      this.moveState = 0;
      return;
    }

    // Adaptive learning
    this.playerHabits.samples++;
    const alpha = 0.02;
    this.playerHabits.jumpFreq = this.playerHabits.jumpFreq * (1 - alpha) + (player.airborne ? alpha : 0);
    this.playerHabits.blockFreq = this.playerHabits.blockFreq * (1 - alpha) + (player.isBlocking ? alpha : 0);

    // Apply movement
    if (this.moveState === 1) this.fighter.moveForward(dt);
    else if (this.moveState === -1) this.fighter.moveBackward(dt);
    else this.fighter.stopMoving();

    if (this.pendingAction) {
      this.pendingAction.delay -= dt;
      if (this.pendingAction.delay <= 0) {
        const fn = this.pendingAction.fn;
        this.pendingAction = null;
        fn();
      }
    }

    this.thinkTimer += dt;
    this.actionTimer -= dt;

    if (this.thinkTimer >= this.thinkInterval && this.actionTimer <= 0) {
        this.thinkTimer = 0;
        this.root.tick(this, player);
    }
  }

  _reactToAttack(player: Fighter): NodeStatus {
    const roll = Math.random();
    if (roll < this.style.blockBias) {
        this.fighter.block();
        this.actionTimer = 400;
    } else if (roll < this.style.blockBias + this.style.dodgeBias) {
        this.fighter.dodge(Math.random() > 0.5 ? 'back' : 'forward');
        this.actionTimer = 500;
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
    if (player.isBlocking && roll < 0.4) {
        this.fighter.attackHeavy();
    } else if (dist < 60) {
        if (roll < 0.5) this.fighter.attackLight();
        else this.fighter.attackHeavy();
    } else {
        this.fighter.attackKick();
    }
    this.actionTimer = 400 + (1 - this.difficulty) * 300;
  }

  switchToStyle(style: string) {
    if ((AI_STYLES as any)[style]) {
        this.style = { ...(AI_STYLES as any)[style] };
        this.root = this._buildTree(); // Rebuild tree with new bias weights
        console.log(`[AI] Style switched to: ${style}`);
    }
  }

  setDifficulty(diff: number) {
    this.difficulty = Math.min(1, Math.max(0, diff));
    this.thinkInterval = 100 + (1 - this.difficulty) * 300;
  }
}

export { AI_STYLES };
