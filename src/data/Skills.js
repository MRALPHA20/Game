// ── Skill Tree Definitions ──────────────────────────────────────

export const SKILL_TREE = {
  // ── Combat Skills ──
  dashStrike: {
    id: 'dashStrike', name: 'Dash Strike',
    desc: 'Dash forward with a powerful strike. High knockback.',
    type: 'special', branch: 'combat', cost: 1, levelReq: 2,
    prereqs: [],
  },
  spinKick: {
    id: 'spinKick', name: 'Spin Kick',
    desc: 'Spinning double kick. Hits twice.',
    type: 'special', branch: 'combat', cost: 1, levelReq: 3,
    prereqs: [],
  },
  shadowWave: {
    id: 'shadowWave', name: 'Shadow Wave',
    desc: 'Release a wave of shadow energy. Long range.',
    type: 'special', branch: 'combat', cost: 2, levelReq: 5,
    prereqs: ['dashStrike'],
  },

  // ── Passive — Offense ──
  sharpBlade: {
    id: 'sharpBlade', name: 'Sharp Blade',
    desc: '+10% Attack damage',
    type: 'passive', branch: 'offense', cost: 1, levelReq: 1,
    prereqs: [],
    bonus: { attackMult: 0.1 },
  },
  criticalEye: {
    id: 'criticalEye', name: 'Critical Eye',
    desc: '+8% Critical hit chance',
    type: 'passive', branch: 'offense', cost: 1, levelReq: 3,
    prereqs: ['sharpBlade'],
    bonus: { critChance: 0.08 },
  },
  comboMaster: {
    id: 'comboMaster', name: 'Combo Master',
    desc: '+20% combo damage bonus',
    type: 'passive', branch: 'offense', cost: 2, levelReq: 5,
    prereqs: ['criticalEye'],
    bonus: { comboDamageMult: 0.2 },
  },

  // ── Passive — Defense ──
  ironSkin: {
    id: 'ironSkin', name: 'Iron Skin',
    desc: '+10% Defense',
    type: 'passive', branch: 'defense', cost: 1, levelReq: 1,
    prereqs: [],
    bonus: { defenseMult: 0.1 },
  },
  quickReflexes: {
    id: 'quickReflexes', name: 'Quick Reflexes',
    desc: 'Block reduces 90% damage instead of 80%',
    type: 'passive', branch: 'defense', cost: 1, levelReq: 3,
    prereqs: ['ironSkin'],
    bonus: { blockEfficiency: 0.1 },
  },
  secondWind: {
    id: 'secondWind', name: 'Second Wind',
    desc: 'Regen 5 HP when below 30% HP each round',
    type: 'passive', branch: 'defense', cost: 2, levelReq: 6,
    prereqs: ['quickReflexes'],
    bonus: { secondWind: true },
  },

  // ── Passive — Energy ──
  innerChi: {
    id: 'innerChi', name: 'Inner Chi',
    desc: '+20 Max Energy',
    type: 'passive', branch: 'energy', cost: 1, levelReq: 2,
    prereqs: [],
    bonus: { energy: 20 },
  },
  chiFlow: {
    id: 'chiFlow', name: 'Chi Flow',
    desc: '+50% Energy regeneration',
    type: 'passive', branch: 'energy', cost: 1, levelReq: 4,
    prereqs: ['innerChi'],
    bonus: { energyRegenMult: 0.5 },
  },
};

export function getAvailableSkills(unlockedSkills, level) {
  return Object.values(SKILL_TREE).filter(skill => {
    if (unlockedSkills.includes(skill.id)) return false;
    if (level < skill.levelReq) return false;
    return skill.prereqs.every(p => unlockedSkills.includes(p));
  });
}

export function getSkillBonuses(unlockedSkills) {
  const bonuses = {
    attackMult: 0, defenseMult: 0, critChance: 0,
    comboDamageMult: 0, blockEfficiency: 0, secondWind: false,
    energy: 0, energyRegenMult: 0,
  };
  for (const id of unlockedSkills) {
    const skill = SKILL_TREE[id];
    if (skill?.bonus) {
      for (const [key, val] of Object.entries(skill.bonus)) {
        if (typeof val === 'boolean') bonuses[key] = val;
        else bonuses[key] = (bonuses[key] || 0) + val;
      }
    }
  }
  return bonuses;
}
