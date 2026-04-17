/**
 * PassiveEngine — centralised handler for skin passive abilities.
 *
 * Fighter.ts already handles character passives (shadow_step, berserker,
 * blur, iron_wall, chi_flow, lethal) via _hasPassive().  This engine handles
 * the same passive IDs for skins that ship with those abilities, so the two
 * systems coexist without conflict.  Each hook receives typed-as-any fighters
 * so there is no circular import with Fighter.ts.
 */

export class PassiveEngine {
  // ─────────────────────────────────────────────────────────────────────────
  // Helpers
  // ─────────────────────────────────────────────────────────────────────────

  private static _pid(fighter: any): string | null {
    return fighter?._stats?.passive?.id ?? fighter?._passiveId?.() ?? null;
  }

  private static _has(fighter: any, ...ids: string[]): boolean {
    const pid = PassiveEngine._pid(fighter);
    return !!pid && ids.includes(pid);
  }

  // ─────────────────────────────────────────────────────────────────────────
  // onHit — called in _doAttack after finalDmg is computed
  // Returns the (possibly modified) damage value.
  // ─────────────────────────────────────────────────────────────────────────
  static onHit(attacker: any, defender: any, damage: number, isCrit: boolean): number {
    const pid = PassiveEngine._pid(attacker);
    if (!pid) return damage;

    let dmg = damage;

    // ── Lifesteal ──────────────────────────────────────────────────────────
    if (pid === 'lifesteal' && dmg > 0) {
      const heal = dmg * 0.10;
      if (attacker.hp != null && attacker.maxHp != null) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
      }
    }
    if (pid === 'lifesteal_strong' && dmg > 0) {
      const heal = dmg * 0.15;
      if (attacker.hp != null && attacker.maxHp != null) {
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
      }
    }

    // ── Execute — bonus damage vs low-HP targets ───────────────────────────
    // Note: 'execute' also handled in takeDamage for the 30% threshold;
    // here we apply the 20%-threshold version (execute_low) and the strong
    // execute at 20%.
    if ((pid === 'execute_low' || pid === 'execute') && defender != null) {
      const hpPct = defender.maxHp > 0 ? defender.hp / defender.maxHp : 1;
      if (hpPct < 0.2) {
        dmg *= 1.8;
      }
    }

    // ── Backstab — first hit of combo deals double damage ──────────────────
    // (Also handled in Fighter._doAttack; passiveEngine version covers skin
    //  passives that arrive via _stats.passive rather than character trait.)
    if (pid === 'backstab') {
      const combo = attacker._combat?.comboCount ?? 0;
      if (combo === 0) dmg *= 2;
    }

    // ── Combo master — damage bonus after 5 combo hits ────────────────────
    if (pid === 'combo_master') {
      const combo = attacker._combat?.comboCount ?? 0;
      if (combo > 5) dmg *= 1.15;
    }

    // ── Chain crit — combo adds to crit chance (passive reads happen before
    //    the roll so we can only post-facto boost damage when isCrit is passed) ─
    // We store the dynamic bonus but the actual roll happens in Fighter; here
    // we handle the case where isCrit was already determined true.
    // (No additional multiplier here — the crit was already counted.)

    // ── Berserker variants ─────────────────────────────────────────────────
    if ((pid === 'berserker_hp' || pid === 'berserker') && attacker.maxHp > 0) {
      dmg *= 1 + (1 - attacker.hp / attacker.maxHp) * 0.5;
    }

    // ── Void drain — steal energy from defender ────────────────────────────
    if (pid === 'void_drain' && defender != null) {
      const steal = 6;
      if (defender._energy != null) {
        defender._energy.energy = Math.max(0, defender._energy.energy - steal);
      }
      if (attacker._energy != null) {
        attacker._energy.energy = Math.min(
          attacker._energy.maxEnergy,
          attacker._energy.energy + steal
        );
      }
    }

    // ── Dodge-strike — bonus damage if the flag is set ────────────────────
    if (attacker._dodgeStrikeReady) {
      dmg *= 1.5;
      attacker._dodgeStrikeReady = false;
    }

    return dmg;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // onReceiveHit — called in takeDamage after defense calc, before HP subtraction
  // Returns the (possibly modified) reduced damage value.
  // ─────────────────────────────────────────────────────────────────────────
  static onReceiveHit(defender: any, attacker: any, damage: number): number {
    const pid = PassiveEngine._pid(defender);
    let dmg = damage;

    // ── Thorns reflect ─────────────────────────────────────────────────────
    if (pid === 'thorns_reflect' && attacker != null) {
      const reflected = dmg * 0.2;
      if (typeof attacker.takeDamage === 'function') {
        attacker.takeDamage(reflected, 0, 0, false, null, true);
      }
    }

    // ── Divine immunity / iron_wall — absorb first hit per round ──────────
    // (iron_wall is already handled in Fighter.takeDamage; this covers the
    //  skin passive 'divine_immunity' which should behave identically.)
    if (pid === 'divine_immunity' && !defender._ironWallUsed) {
      defender._ironWallUsed = true;
      defender.lastReaction = 'DIVINE IMMUNITY!';
      defender._soundCallback?.('block');
      return 0;
    }

    // ── Damage reduction passives ──────────────────────────────────────────
    // Note: Fighter.ts already applies 0.85 for these via _hasPassive();
    // this branch covers skin passives that arrive only through _stats.passive
    // and were NOT already caught by Fighter._hasPassive (which checks the
    // same field).  If Fighter already reduced, this is a no-op for those
    // fighters — acceptable double-coverage guard.
    if (PassiveEngine._has(defender, 'damage_reduction', 'armor_up', 'hero_resistance', 'holy_armor')) {
      // Only apply if Fighter.ts did NOT already apply the reduction.
      // Fighter.ts checks _hasPassive which reads _stats.passive — same source.
      // To avoid double-applying we rely on Fighter.ts as the authoritative
      // handler; PassiveEngine skips these here.
    }

    // ── Ghost dodge — 20% chance to fully evade ───────────────────────────
    if (pid === 'ghost_dodge' && Math.random() < 0.20) {
      defender.lastReaction = 'GHOST DODGE!';
      defender._soundCallback?.('dodge');
      return 0;
    }

    // ── Shadow clone — 25% chance to absorb at no HP cost ─────────────────
    if (pid === 'shadow_clone' && Math.random() < 0.25) {
      defender.lastReaction = 'CLONE!';
      return 0;
    }

    return dmg;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // onKill — called when a fighter's HP reaches 0 (not reviving)
  // ─────────────────────────────────────────────────────────────────────────
  static onKill(attacker: any, victim: any): void {
    const pid = PassiveEngine._pid(attacker);
    if (!pid) return;

    // ── Lifeline — small HP restore on kill ───────────────────────────────
    if (pid === 'lifeline' && attacker.hp != null && attacker.maxHp != null) {
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + 6);
    }

    // ── Soul harvest — gain energy on kill ────────────────────────────────
    if (pid === 'soul_harvest' && attacker._energy != null) {
      attacker._energy.energy = Math.min(
        attacker._energy.maxEnergy,
        attacker._energy.energy + 8
      );
    }

    // ── Momentum — brief speed boost after kill ───────────────────────────
    if (pid === 'momentum') {
      attacker._momentumTimer = 2000; // milliseconds; consumed in FightScene/update
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // onRoundStart — called in resetForRound
  // ─────────────────────────────────────────────────────────────────────────
  static onRoundStart(fighter: any): void {
    // Clear per-round passive flags
    fighter._ironWallUsed = false;         // already set in resetForRound, belt-and-suspenders
    fighter._furyFrames = 0;
    fighter._dodgeStrikeReady = false;
    fighter._counterDamageMult = 1;
    fighter._momentumTimer = 0;
    fighter._nanoRepairAccum = 0;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // onEnergyRegen — called in update() energy regen section
  // Returns a multiplier to apply on top of the base regen value.
  // ─────────────────────────────────────────────────────────────────────────
  static onEnergyRegen(fighter: any): number {
    const pid = PassiveEngine._pid(fighter);
    if (!pid) return 1;

    // ── Energy boost passives ──────────────────────────────────────────────
    // Note: Fighter.ts already handles these via passiveRegen; PassiveEngine
    // returns 1 so there is no double-application.  The wiring in Fighter.ts
    // multiplies PassiveEngine.onEnergyRegen into the calculation separately.
    if (pid === 'energy_boost' || pid === 'inner_battery' || pid === 'mana_flow') {
      // Fighter.ts passiveRegen already set to 1.5 — return 1 to avoid doubling.
      return 1;
    }

    // ── Chi flow — doubled regen at low energy ─────────────────────────────
    // Fighter.ts already handles this; return 1.
    if (pid === 'chi_flow') {
      return 1;
    }

    return 1;
  }

  // ─────────────────────────────────────────────────────────────────────────
  // onComboHit — called in _checkHits after every confirmed combo hit
  // ─────────────────────────────────────────────────────────────────────────
  static onComboHit(attacker: any, comboCount: number): void {
    const pid = PassiveEngine._pid(attacker);
    if (!pid) return;

    // ── Rage — fury window at 5+ combo ────────────────────────────────────
    if (pid === 'rage' && comboCount >= 5) {
      attacker._furyFrames = 20;
    }

    // ── Hyper armor — ignore stagger during ATTACK/SPECIAL ────────────────
    if (pid === 'hyper_armor') {
      // Set flag; FightScene checks attacker._hyperArmor in _checkHits
      attacker._hyperArmor = true;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // onBlock — called when a block succeeds (not parry, not blur)
  // ─────────────────────────────────────────────────────────────────────────
  static onBlock(fighter: any, blockedDamage: number): void {
    const pid = PassiveEngine._pid(fighter);
    if (!pid) return;

    // ── Counter master — next hit deals double damage ─────────────────────
    if (pid === 'counter_master') {
      fighter._counterDamageMult = 2;
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // onDodge — called when a dodge is triggered (isDodging becomes true)
  // ─────────────────────────────────────────────────────────────────────────
  static onDodge(fighter: any, attacker?: any): void {
    const pid = PassiveEngine._pid(fighter);
    if (!pid) return;

    // ── Dodge strike — next attack gets a 1.5× bonus ──────────────────────
    if (pid === 'dodge_strike') {
      fighter._dodgeStrikeReady = true;
    }

    // ── Time warp — freeze attacker on perfect dodge ───────────────────────
    if (pid === 'time_warp' && attacker != null) {
      if (typeof attacker.applyStatus === 'function') {
        attacker.applyStatus('freeze', 500, 0.4);
      }
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // onLowHP — called in update() when HP < 30% of max
  // ─────────────────────────────────────────────────────────────────────────
  static onLowHP(fighter: any, hpPercent: number, dtSec: number): void {
    const pid = PassiveEngine._pid(fighter);
    if (!pid) return;

    // ── Nano repair — slow HP regen when below 50% HP ─────────────────────
    if (pid === 'nano_repair' && hpPercent < 0.5) {
      const tickHeal = fighter._health?.maxHp ?? fighter.maxHp ?? 0;
      if (tickHeal > 0) {
        const healAmount = tickHeal * 0.01 * dtSec; // 1% maxHp per second
        if (fighter._health != null) {
          fighter._health.hp = Math.min(
            fighter._health.maxHp,
            fighter._health.hp + healAmount
          );
        } else if (fighter.hp != null && fighter.maxHp != null) {
          fighter.hp = Math.min(fighter.maxHp, fighter.hp + healAmount);
        }
      }
    }
  }
}
