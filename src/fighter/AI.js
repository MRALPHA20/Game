// ── Enemy AI State Machine ──────────────────────────────────────
// Different difficulty levels and fighting styles for varied opponents

const AI_STYLES = {
  aggressive: { attackBias: 0.8, blockBias: 0.1, dodgeBias: 0.1, reactionTime: 400, comboChance: 0.3 },
  defensive:  { attackBias: 0.3, blockBias: 0.5, dodgeBias: 0.2, reactionTime: 250, comboChance: 0.15 },
  balanced:   { attackBias: 0.5, blockBias: 0.3, dodgeBias: 0.2, reactionTime: 300, comboChance: 0.25 },
  berserker:  { attackBias: 0.9, blockBias: 0.02, dodgeBias: 0.08, reactionTime: 500, comboChance: 0.5 },
  ninja:      { attackBias: 0.5, blockBias: 0.15, dodgeBias: 0.35, reactionTime: 200, comboChance: 0.4 },
  boss:       { attackBias: 0.6, blockBias: 0.2, dodgeBias: 0.2, reactionTime: 180, comboChance: 0.5 },
};

export default class AI {
  constructor(fighter, difficulty = 0.5, style = 'balanced') {
    this.fighter = fighter;
    this.difficulty = Math.min(1, Math.max(0, difficulty)); // 0-1
    this.style = AI_STYLES[style] || AI_STYLES.balanced;

    // Decision timers
    this.thinkTimer = 0;
    this.thinkInterval = 200 + (1 - difficulty) * 400; // Faster decisions at higher difficulty
    this.actionTimer = 0;
    this.currentAction = null;

    // State
    this.preferredRange = 100 + Math.random() * 60;
    this.isRetreating = false;
    this.comboStep = 0;
    this.lastPlayerState = null;
  }

  update(dt, player) {
    const fighter = this.fighter;
    if (fighter.state === 'dead' || fighter.state === 'knockdown') return;

    this.thinkTimer += dt;
    this.actionTimer -= dt;

    if (this.thinkTimer < this.thinkInterval) return;
    this.thinkTimer = 0;

    const dist = Math.abs(player.x - fighter.x);
    const tooClose = dist < 50;
    const inRange = dist < this.preferredRange + 30;
    const tooFar = dist > this.preferredRange + 80;
    const playerAttacking = player.isAttacking();
    const playerBlocking = player.isBlocking;

    // ── Decision Logic ──

    // React to player attacks
    if (playerAttacking && this.lastPlayerState !== 'attack') {
      const reactRoll = Math.random();
      if (reactRoll < this.style.blockBias * this.difficulty) {
        fighter.block();
        this.actionTimer = 400;
        this.lastPlayerState = 'attack';
        return;
      } else if (reactRoll < (this.style.blockBias + this.style.dodgeBias) * this.difficulty) {
        fighter.dodge(Math.random() > 0.5 ? 'back' : 'forward');
        this.actionTimer = 400;
        this.lastPlayerState = 'attack';
        return;
      }
    }
    this.lastPlayerState = playerAttacking ? 'attack' : 'idle';

    // In combo
    if (this.comboStep > 0 && inRange && this.actionTimer <= 0) {
      this._continueCombo();
      return;
    }

    // Too far — approach
    if (tooFar && fighter.canAct()) {
      fighter.moveForward(dt * 3);
      return;
    }

    // In range — make a decision
    if (inRange && this.actionTimer <= 0) {
      const roll = Math.random();

      if (roll < this.style.attackBias * (0.5 + this.difficulty * 0.5)) {
        this._chooseAttack(dist, playerBlocking);
      } else if (roll < this.style.attackBias + this.style.dodgeBias) {
        if (tooClose) {
          fighter.dodge('back');
          this.actionTimer = 500;
        } else {
          // Reposition
          fighter.moveBackward(dt * 2);
          this.actionTimer = 200;
        }
      } else {
        // Wait / idle for a beat
        fighter.stopMoving();
        this.actionTimer = 150 + Math.random() * 200;
      }
      return;
    }

    // Default: approach cautiously
    if (fighter.canAct() && !inRange) {
      if (Math.random() > 0.3) {
        fighter.moveForward(dt * 2);
      } else {
        fighter.stopMoving();
      }
    }
  }

  _chooseAttack(dist, playerBlocking) {
    const fighter = this.fighter;
    const roll = Math.random();

    // Use special if available and enough energy
    if (fighter.specials.length > 0 && fighter.energy > 40 && roll < 0.2 * this.difficulty) {
      const idx = Math.floor(Math.random() * fighter.specials.length);
      fighter.useSpecial(idx);
      this.actionTimer = 600;
      return;
    }

    // Start a combo?
    if (roll < this.style.comboChance * this.difficulty) {
      this.comboStep = 1;
      fighter.attackLight();
      this.actionTimer = 250;
      return;
    }

    // Pick single attack
    if (playerBlocking && roll < 0.4) {
      // Heavy to break block
      fighter.attackHeavy();
    } else if (dist < 70) {
      // Close range — mix kicks and punches
      const atk = Math.random();
      if (atk < 0.3) fighter.attackLight();
      else if (atk < 0.55) fighter.attackKick();
      else if (atk < 0.75) fighter.attackHeavy();
      else fighter.attackHeavyKick();
    } else {
      // Medium range — use reaching attacks
      if (Math.random() < 0.5) fighter.attackKick();
      else fighter.attackLight();
    }
    this.actionTimer = 300 + (1 - this.difficulty) * 300;
  }

  _continueCombo() {
    const fighter = this.fighter;
    this.comboStep++;

    switch (this.comboStep) {
      case 2: fighter.attackLight(); break;
      case 3: fighter.attackKick(); break;
      case 4:
        if (Math.random() < 0.5) fighter.attackHeavy();
        else fighter.attackHeavyKick();
        this.comboStep = 0; // Combo done
        break;
      default:
        this.comboStep = 0;
    }
    this.actionTimer = 200;
  }
}

export { AI_STYLES };
